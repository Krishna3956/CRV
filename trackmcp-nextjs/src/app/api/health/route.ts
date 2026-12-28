import { appendFileSync, readFileSync } from "node:fs";
import os from "node:os";
import { profilerState, recordRoute, routeCounts, routeMemoryGrowth } from "../../../lib/diagnostics/route-counters.ts";
import { getHeapSpaceStatistics, getHeapStatistics } from "node:v8";
import { NextResponse } from "next/server.js";

/* Deploy marker: this comment exists only to move a file under src/ so the
   deploy workflow runs, which replaces instances running the drained wrapper.
   Remove it after the drain is proven in production. */
/**
 * Public, credential-free runtime identity and process diagnostics.
 *
 * A commit SHA is non-secret release metadata, and so are memory sizes, V8
 * space totals, per-route request counts and the instance hostname. No
 * configuration, no customer data, no payloads, no identifiers.
 *
 * The point of the diagnostics is a crash this service had: a process that
 * died at the heap ceiling every half hour while a second instance of the same
 * build sat flat at 85 MB. Totals alone could not say whether the growth was
 * retained objects, one huge buffer, or something outside the V8 heap, so this
 * reports the per-space breakdown and the external/arrayBuffer counters too.
 * `samples` carries the recent shape of this instance, including across a
 * process restart on the same instance, so a death leaves evidence rather than
 * a gap between two polls.
 */
const MAX_SAMPLES = 24;
const MAX_ROUTES = 64;
const SAMPLE_FILE = "/tmp/trackmcp-health-samples.jsonl";

type Sample = { at: string; uptime_s: number; rss_mb: number; heap_used_mb: number };

type Diagnostics = {
  samples: Sample[];
  routes: Map<string, number>;
  instance: string;
};

// Module scope, but bounded twice over: one entry per known route (the map is
// capped and stops growing), and a fixed-length ring of samples. This endpoint
// is what is being used to investigate a suspected unbounded accumulator, so it
// must not become one.
const diagnostics: Diagnostics = {
  samples: [],
  routes: new Map(),
  // The Dockerfile pins HOSTNAME=0.0.0.0 for the standalone server, so the
  // container hostname is the identity that actually distinguishes instances.
  instance: (() => {
    try {
      const name = os.hostname();
      if (name && name !== "0.0.0.0") return name.slice(0, 64);
    } catch {
      // Fall through to the environment.
    }
    const env = process.env.HOSTNAME;
    return typeof env === "string" && env && env !== "0.0.0.0" ? env.slice(0, 64) : "unknown";
  })(),
};

let hydrated = false;

function hydrateSamples(): void {
  if (hydrated) return;
  hydrated = true;
  try {
    // Best effort only: a read-only or full filesystem must never break health.
    const raw = readFileSync(SAMPLE_FILE, "utf8");
    const parsed = raw.split("\n").filter(Boolean).slice(-MAX_SAMPLES);
    for (const line of parsed) {
      try {
        const sample = JSON.parse(line) as Sample;
        if (typeof sample?.uptime_s === "number" && typeof sample?.heap_used_mb === "number") diagnostics.samples.push(sample);
      } catch {
        // A truncated tail line is expected after a hard kill; skip it.
      }
    }
  } catch {
    // No file yet.
  }
}

function record(sample: Sample): void {
  diagnostics.samples.push(sample);
  while (diagnostics.samples.length > MAX_SAMPLES) diagnostics.samples.shift();
  try {
    appendFileSync(SAMPLE_FILE, `${JSON.stringify(sample)}\n`);
  } catch {
    // Best effort; the in-process ring is still reported.
  }
}

export function GET() {
  hydrateSamples();
  const releaseSha = process.env.TRACKMCP_RELEASE_SHA;
  const usage = process.memoryUsage();
  const megabytes = (bytes: number) => Math.round(bytes / (1024 * 1024));
  const sample: Sample = {
    at: new Date().toISOString(),
    uptime_s: Math.round(process.uptime()),
    rss_mb: megabytes(usage.rss),
    heap_used_mb: megabytes(usage.heapUsed),
  };
  record(sample);
  recordRoute("/api/health");
  return NextResponse.json(
    {
      status: "ok",
      release_sha: typeof releaseSha === "string" && /^[0-9a-f]{40}$/.test(releaseSha) ? releaseSha : "unknown",
      instance: diagnostics.instance,
      memory: {
        rss_mb: megabytes(usage.rss),
        heap_used_mb: megabytes(usage.heapUsed),
        /* The same heap as V8 measures it. heap_used_mb above is what the
           process reports for itself, and the two have disagreed by a factor
           of twenty on a dying instance - 142 MB against 2,043 MB - which is
           why the profiler trigger never fired. Both are reported so the next
           disagreement shows up in the first minute rather than in a night of
           silence. */
        heap_used_v8_mb: megabytes(getHeapStatistics().used_heap_size),
        heap_total_mb: megabytes(usage.heapTotal),
        heap_limit_mb: megabytes(getHeapStatistics().heap_size_limit),
        external_mb: megabytes(usage.external),
        array_buffers_mb: megabytes(usage.arrayBuffers),
      },
      spaces: getHeapSpaceStatistics().map((space) => ({
        name: space.space_name,
        size_mb: megabytes(space.space_size),
        used_mb: megabytes(space.space_used_size),
      })),
      requests: routeCounts(),
      route_memory: routeMemoryGrowth(),
      profiler: profilerState(),
      samples: diagnostics.samples.slice(-MAX_SAMPLES),
      node_options: typeof process.env.NODE_OPTIONS === "string" ? process.env.NODE_OPTIONS : null,
      uptime_s: Math.round(process.uptime()),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
