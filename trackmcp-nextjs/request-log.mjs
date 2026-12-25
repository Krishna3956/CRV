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

function install() {
  if (http[installed]) return false;
  http[installed] = true;

  const originalEmit = http.Server.prototype.emit;
  http.Server.prototype.emit = function emit(event, ...args) {
    if (event !== "request" || DISABLED) return originalEmit.call(this, event, ...args);
    const request = args[0];
    const response = args[1];
    if (!request || !response) return originalEmit.call(this, event, ...args);

    const startedAt = process.hrtime.bigint();
    const before = process.memoryUsage();
    const method = typeof request.method === "string" ? request.method.slice(0, 10) : "GET";
    const route = routeOf(request.url);

    response.once("finish", () => {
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
            rss: megabytes(after.rss),
            heap: megabytes(after.heapUsed),
            ab: megabytes(after.arrayBuffers),
            drss: megabytes(after.rss - before.rss),
            dheap: megabytes(after.heapUsed - before.heapUsed),
            dab: megabytes(after.arrayBuffers - before.arrayBuffers),
          }) + "\n",
        );
      } catch {
        // Logging must never break a response.
      }
    });

    return originalEmit.call(this, event, ...args);
  };

  return true;
}

install();

export { install, routeOf };
