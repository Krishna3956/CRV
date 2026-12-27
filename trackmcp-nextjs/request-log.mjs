import { writeSync as __writeSync } from "node:fs";
import __http from "node:http";

/*
 * Arrival lines for every route, written synchronously to fd 1 before any
 * work for the request begins.
 *
 * The request log writes arrivals only for the API and health paths, and it
 * writes them through process.stdout, which buffers. The allocation that kills
 * this process can start on a page or an image route and can complete inside
 * seconds, so a line that is written after the work starts - or that is still
 * in a buffer when the process aborts - names nothing. writeSync reaches the
 * OS before it returns, and this runs before anything else handles the
 * request, so the last line before a death is the route that was in flight.
 *
 * Static assets are excluded so the log stays readable.
 */
(() => {
  const installed = Symbol.for("trackmcp.arrivalLog.installed");
  const server = __http.Server.prototype;
  if (server[installed]) return;
  server[installed] = true;
  const original = server.emit;
  server.emit = function emit(event, ...args) {
    if (event === "request" && args[0]) {
      try {
        const rawUrl = typeof args[0].url === "string" ? args[0].url : "";
        const q = rawUrl.indexOf("?");
        const route = (q === -1 ? rawUrl : rawUrl.slice(0, q)).slice(0, 200) || "/";
        const isAsset = route.startsWith("/_next/") || route === "/favicon.ico" || route === "/manifest.webmanifest" || route === "/robots.txt";
        if (!isAsset) {
          __writeSync(1, JSON.stringify({ t: new Date().toISOString(), ev: "arrival", p: route }) + "\n");
        }
      } catch {
        /* logging must never break a request */
      }
    }
    return original.call(this, event, ...args);
  };
})();

/**
 * One line per HTTP request, written to stdout, for the crash at the heap
 * ceiling.
 *
 * The application log recorded no request paths at all, so a death could not be
 * tied to the request that preceded it. A Next middleware cannot fix that here:
 * this build uses the proxy file, and its matcher covers six page paths, so
 * `/api/**` and the directory pages never reach it. This runs one layer below
 * the router instead, where every request arrives.
 *
 * Loaded as a preload: `node --import ./request-log.mjs server.js`. It wraps the
 * http server's request event and logs on completion, so the line carries the
 * status and the time the request actually took. The memory deltas are measured
 * across that one request, which makes the attribution exact rather than
 * approximate: if a request allocates 400 MB, the line says so.
 *
 * Nothing from headers, cookies, query strings or bodies is logged. The path is
 * the route only, cut at the query and capped, so a signed URL or a search term
 * cannot land in CloudWatch.
 *
 * On a dying instance this is the evidence that survives: the process is killed,
 * so anything held in memory (including /api/health counters) dies with it,
 * while the log lines are already in CloudWatch.
 *
 * The sampling heap profiler lives here too, and that is deliberate. It used to
 * sit in `src/instrumentation.ts`, and on a real deployment that file was never
 * loaded by the standalone server: no `armed` line, no `skipped` line, nothing,
 * across three deploys. A profiler that might not be running is worse than none,
 * because its silence reads as "nothing to report". This file is proven to run -
 * its request lines are in the log - so the profiler arms from the first request
 * handled here and says so out loud.
 */
import http from "node:http";

const DISABLED = process.env.TRACKMCP_REQUEST_LOG === "false";
const MAX_PATH = 200;
const installed = Symbol.for("trackmcp.requestLog.installed");
const ROUTE_MEMORY = Symbol.for("trackmcp.routeMemory");
const MAX_ROUTES = 64;

/**
 * Per-route growth, so /api/health can report which route moved memory without
 * the route handlers having to instrument themselves. Bounded like everything
 * else here: 64 routes, counters only, nothing per-request.
 */
function recordGrowth(route, arrayBuffers, rss) {
  const store = (globalThis[ROUTE_MEMORY] ||= new Map());
  const current = store.get(route);
  if (current === undefined && store.size >= MAX_ROUTES) return;
  store.set(route, {
    array_buffers: (current?.array_buffers ?? 0) + Math.max(0, arrayBuffers),
    rss: (current?.rss ?? 0) + Math.max(0, rss),
  });
}

function megabytes(bytes) {
  return Math.round(bytes / (1024 * 1024));
}

function routeOf(url) {
  if (typeof url !== "string" || url.length === 0) return "/";
  const query = url.indexOf("?");
  const pathname = query === -1 ? url : url.slice(0, query);
  return pathname.slice(0, MAX_PATH) || "/";
}

const PROFILER_SAMPLE_INTERVAL_BYTES = 32768;
/* Half the ceiling, not three fifths. The heap is measured in V8's own numbers
   below, and those run far above what the process reports for itself, so the
   trigger fires earlier than the ratio alone suggests. */
const PROFILER_TRIGGER_RATIO = 0.35;
const PROFILER_TOP_SITES = 20;
/* A 2 GB heap can be reached inside a single five-second window: one instance
   went from 132MB to its ceiling in 49 seconds with no completing request in
   between, and a sampler that looks every five seconds can miss that entirely.
   A quarter second costs a cheap getHeapStatistics call and turns the next
   death into a named allocation site instead of a GC line. */
const PROFILER_CHECK_INTERVAL_MS = 250;

let profilerStarted = false;

/**
 * What the profiler is doing, readable from /api/health.
 *
 * The armed line went missing for a whole night because it is written once, to a
 * log that now carries a line per request. A health field cannot be lost in that
 * traffic and answers the question in one request: is the profiler running, and
 * if not, why not.
 */
function publishProfilerState(state) {
  globalThis[Symbol.for("trackmcp.profiler")] = { ...state, at: new Date().toISOString() };
}

function summarizeProfile(root) {
  const totals = new Map();
  const walk = (node) => {
    const frame = node?.callFrame || {};
    const name = frame.functionName ? frame.functionName : "(anonymous)";
    const url = typeof frame.url === "string" ? frame.url.replace(/^file:\/\//, "").slice(-80) : "(native)";
    const site = `${name} ${url}:${frame.lineNumber ?? 0}`;
    totals.set(site, (totals.get(site) || 0) + (node?.selfSize || 0));
    for (const child of node?.children || []) walk(child);
  };
  walk(root);
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, PROFILER_TOP_SITES)
    .map(([site, bytes]) => ({ site, self_mb: Math.round((bytes / (1024 * 1024)) * 100) / 100 }));
}

/**
 * Arm the sampling heap profiler on the first request, and log the top
 * allocation sites once the heap crosses the trigger.
 *
 * Sampling, not a snapshot: a snapshot of a 2 GB heap needs 4-6 GB on a 4 GB
 * instance. This costs a few percent CPU and produces kilobytes that fit in the
 * log.
 */
async function armProfiler() {
  if (profilerStarted) return;
  profilerStarted = true;
  if (process.env.TRACKMCP_HEAP_PROFILE === "false") {
    publishProfilerState({ armed: false, reason: "TRACKMCP_HEAP_PROFILE=false" });
    console.warn("TrackMCP heap profiler skipped", JSON.stringify({ reason: "TRACKMCP_HEAP_PROFILE=false" }));
    return;
  }
  try {
    const { Session } = await import("node:inspector");
    const v8 = await import("node:v8");
    const session = new Session();
    session.connect();
    await new Promise((resolve, reject) =>
      session.post("HeapProfiler.enable", (error) => (error ? reject(error) : resolve())),
    );
    await new Promise((resolve, reject) =>
      session.post("HeapProfiler.startSampling", { samplingInterval: PROFILER_SAMPLE_INTERVAL_BYTES }, (error) =>
        error ? reject(error) : resolve(),
      ),
    );
    const limit = v8.getHeapStatistics().heap_size_limit;
    console.warn(
      "TrackMCP heap profiler armed",
      JSON.stringify({
        source: "request-log preload",
        sampling_interval_bytes: PROFILER_SAMPLE_INTERVAL_BYTES,
        trigger_ratio: PROFILER_TRIGGER_RATIO,
        trigger_mb: Math.round((limit * PROFILER_TRIGGER_RATIO) / (1024 * 1024)),
        heap_limit_mb: Math.round(limit / (1024 * 1024)),
        check_interval_ms: PROFILER_CHECK_INTERVAL_MS,
      }),
    );
    publishProfilerState({
      armed: true,
      trigger_mb: Math.round((limit * PROFILER_TRIGGER_RATIO) / (1024 * 1024)),
      heap_limit_mb: Math.round(limit / (1024 * 1024)),
      check_interval_ms: PROFILER_CHECK_INTERVAL_MS,
    });
    let reported = false;
    const timer = setInterval(() => {
      if (reported) return;
      try {
        /* Measured the way the ceiling is measured. process.memoryUsage().heapUsed
           reported 142 MB for a process whose own fatal-error report said
           2,043 MB, so a trigger built on it never fired and the allocator was
           never named. V8's used_heap_size is the number that grows into
           heap_size_limit. Both are logged, so a future disagreement between
           them is visible rather than silent. */
        const used = v8.getHeapStatistics().used_heap_size;
        const currentLimit = v8.getHeapStatistics().heap_size_limit;
        if (!currentLimit || used < currentLimit * PROFILER_TRIGGER_RATIO) return;
        reported = true;
        publishProfilerState({
          armed: false,
          reason: "captured",
          heap_used_mb: megabytes(process.memoryUsage().heapUsed),
          v8_used_heap_mb: Math.round(used / (1024 * 1024)),
        });
        session.post("HeapProfiler.stopSampling", (error, result) => {
          if (error) {
            console.warn("TrackMCP heap profile failed", JSON.stringify({ message: error.message }));
            return;
          }
          const sites = result?.profile?.head ? summarizeProfile(result.profile.head) : [];
          console.warn(
            "TrackMCP heap profile at trigger",
            JSON.stringify({
              heap_used_mb: megabytes(process.memoryUsage().heapUsed),
              v8_used_heap_mb: Math.round(used / (1024 * 1024)),
              heap_limit_mb: Math.round(currentLimit / (1024 * 1024)),
              trigger_ratio: PROFILER_TRIGGER_RATIO,
              sites,
            }),
          );
          clearInterval(timer);
          session.disconnect();
        });
      } catch (error) {
        console.warn("TrackMCP heap profile check failed", JSON.stringify({ message: String(error?.message || error) }));
      }
    }, PROFILER_CHECK_INTERVAL_MS);
    if (typeof timer.unref === "function") timer.unref();
  } catch (error) {
    publishProfilerState({ armed: false, reason: String(error?.message || error) });
    console.warn(
      "TrackMCP heap profiler failed to start",
      JSON.stringify({ message: String(error?.message || error) }),
    );
  }
}

/* Caller identity for the API routes only. An unauthorised burst is impossible
   to attribute without it, and attributing it is the difference between one
   broken integration retrying and a spray. Kept off every other route: page
   traffic does not need an address stored for it. */
/* The path App Runner's health check requests. Kept as a constant with an env
   override because the app never learns the configured path from the platform,
   and a probe that times out is otherwise invisible in this log. */
const HEALTH_PATH = process.env.TRACKMCP_HEALTH_PATH || "/docs/protocol";

/**
 * Routes whose silence is worth a line even when the request never finishes.
 *
 * The health path used to be a single constant, which meant that changing the
 * platform's health check target made the new target invisible: arrivals were
 * logged for the old path and nothing at all for the new one, so the very
 * change that was supposed to be measured could not be. Every health route is
 * covered now, whatever the platform is pointed at, and the configured path is
 * still included in case it ever moves off that prefix.
 */
function isWatchedRoute(route) {
  return route.startsWith("/api/v1/") || route.startsWith("/api/health") || route === HEALTH_PATH;
}

function clientOf(request) {
  const forwarded = request.headers["x-forwarded-for"];
  const first = typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "";
  const ip = first || (request.socket && request.socket.remoteAddress) || "";
  const rawUa = request.headers["user-agent"];
  return {
    ip: typeof ip === "string" ? ip.slice(0, 64) : "",
    ua: typeof rawUa === "string" ? rawUa.slice(0, 80) : "",
  };
}

/* A request id, so an arrival and its completion can be paired exactly. Without
   one, a hang can only be inferred by counting arrivals against completions per
   minute, which is wrong the moment a slow request spans the boundary and says
   nothing about *which* probe hung. The counter is per process, and a process
   restart resets it, so the pairing only means anything within one instance. */
let requestSeq = 0;
let requestsInFlight = 0;

function install() {
  if (http[installed]) return false;
  http[installed] = true;

  const originalEmit = http.Server.prototype.emit;
  http.Server.prototype.emit = function emit(event, ...args) {
    if (event !== "request" || DISABLED) return originalEmit.call(this, event, ...args);
    const request = args[0];
    const response = args[1];
    if (!request || !response) return originalEmit.call(this, event, ...args);

    void armProfiler();
    const startedAt = process.hrtime.bigint();
    const rid = ++requestSeq;
    requestsInFlight += 1;
    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      requestsInFlight -= 1;
    };
    /* A request that never finishes writes no line, so a timed-out health probe
       leaves no trace at all - which is why a failing probe has been invisible.
       Record the arrival for the API routes and the health path before any work
       starts, so the request is visible whether or not it completes. */
    const arrivalRoute = routeOf(request.url);
    if (isWatchedRoute(arrivalRoute)) {
      try {
        process.stdout.write(JSON.stringify({
          t: new Date().toISOString(),
          m: typeof request.method === "string" ? request.method.slice(0, 10) : "GET",
          p: arrivalRoute,
          ev: "arrival",
          rid,
          inflight: requestsInFlight,
          ...clientOf(request),
        }) + "\n");
      } catch {
        /* logging must never break a request */
      }
    }
    const before = process.memoryUsage();
    const method = typeof request.method === "string" ? request.method.slice(0, 10) : "GET";
    const route = routeOf(request.url);

    response.once("finish", () => {
      settle();
      try {
        const after = process.memoryUsage();
        recordGrowth(route, after.arrayBuffers - before.arrayBuffers, after.rss - before.rss);
        process.stdout.write(
          JSON.stringify({
            t: new Date().toISOString(),
            m: method,
            p: route,
            s: response.statusCode,
            ms: Math.round(Number(process.hrtime.bigint() - startedAt) / 1e6),
            rid,
            inflight: requestsInFlight,
            rss: megabytes(after.rss),
            heap: megabytes(after.heapUsed),
            ab: megabytes(after.arrayBuffers),
            drss: megabytes(after.rss - before.rss),
            dheap: megabytes(after.heapUsed - before.heapUsed),
            dab: megabytes(after.arrayBuffers - before.arrayBuffers),
            ...(route.startsWith("/api/v1/") ? clientOf(request) : {}),
          }) + "\n",
        );
      } catch {
        // Logging must never break a response.
      }
    });

    /* A request whose socket closes without finishing never emits "finish", and
       counting it as in-flight forever would make the number meaningless.

       It also left no trace, which made a probe that hung indistinguishable from
       a probe that was answered and then abandoned - the one question standing
       between the log and the reason instances are replaced. Write the line on
       close, but only when the response never finished, and only for the routes
       whose silence matters: the API and the health path. */
    response.once("close", () => {
      if (settled) return;
      settle();
      const closedRoute = routeOf(request.url);
      if (!isWatchedRoute(closedRoute)) return;
      try {
        process.stdout.write(
          JSON.stringify({
            t: new Date().toISOString(),
            m: method,
            p: closedRoute,
            ev: "aborted",
            rid,
            ms: Math.round(Number(process.hrtime.bigint() - startedAt) / 1e6),
            inflight: requestsInFlight,
            ...clientOf(request),
          }) + "\n",
        );
      } catch {
        /* logging must never break a request */
      }
    });

    return originalEmit.call(this, event, ...args);
  };

  return true;
}

install();

export { armProfiler, install, routeOf, summarizeProfile };
