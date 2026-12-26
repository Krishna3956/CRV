/**
 * Per-instance request counters and memory growth, bounded by route.
 *
 * The service had a process die at the heap ceiling every half hour while a
 * second instance of the same build sat flat. Totals could not say which
 * instance served what, and the crash logs showed the growth was mostly
 * outside the V8 heap, so a count per route was not enough: the useful pair is
 * which route was being served while resident and arrayBuffer memory jumped.
 *
 * Each `recordRoute` call takes one `process.memoryUsage()` reading and
 * attributes the growth since the previous call to the route that just ran.
 * Under concurrent requests that attribution is approximate by construction:
 * a jump is credited to whichever route reported next. It is a diagnostic for
 * a dying instance, not an accounting ledger, and it is documented as such so
 * nobody reads a single sample as proof.
 *
 * Both maps are keyed by route and capped, and nothing per-request is
 * retained, so this cannot itself become the accumulator it is looking for.
 */
const MAX_ROUTES = 64;

type Growth = { array_buffers: number; rss: number };

const counts = new Map<string, number>();
const growth = new Map<string, Growth>();

const initial = process.memoryUsage();
let lastArrayBuffers = initial.arrayBuffers;
let lastRss = initial.rss;

function megabytes(bytes: number): number {
  return Math.round(bytes / (1024 * 1024));
}

export function recordRoute(route: string): void {
  const key = route.slice(0, 96);
  const current = counts.get(key);
  if (current === undefined && counts.size >= MAX_ROUTES) return;
  counts.set(key, (current ?? 0) + 1);

  const usage = process.memoryUsage();
  const arrayBuffersDelta = usage.arrayBuffers - lastArrayBuffers;
  const rssDelta = usage.rss - lastRss;
  lastArrayBuffers = usage.arrayBuffers;
  lastRss = usage.rss;

  // Only growth is kept. A route that frees memory is not evidence of the
  // accumulator, and summing signed deltas would let a large drop hide it.
  if (arrayBuffersDelta <= 0 && rssDelta <= 0) return;
  const previous = growth.get(key) ?? { array_buffers: 0, rss: 0 };
  growth.set(key, {
    array_buffers: previous.array_buffers + Math.max(0, arrayBuffersDelta),
    rss: previous.rss + Math.max(0, rssDelta),
  });
}

export function routeCounts(): Record<string, number> {
  return Object.fromEntries(counts.entries());
}

/**
 * The preload (request-log.mjs) sees every request, including /api/** routes the
 * proxy matcher never reaches, and publishes its own per-route growth on a
 * global. Merge it with whatever the handlers recorded here so the endpoint
 * reports the whole surface rather than the two routes that call recordRoute.
 */
type PreloadGrowth = Map<string, { array_buffers?: number; rss?: number }>;

export function routeMemoryGrowth(): Record<string, { array_buffers_mb: number; rss_mb: number }> {
  const out: Record<string, { array_buffers_mb: number; rss_mb: number }> = {};
  for (const [route, value] of growth.entries()) {
    out[route] = { array_buffers_mb: megabytes(value.array_buffers), rss_mb: megabytes(value.rss) };
  }
  const preload = (globalThis as { [key: symbol]: unknown })[Symbol.for("trackmcp.routeMemory")];
  if (preload instanceof Map) {
    for (const [route, value] of (preload as PreloadGrowth).entries()) {
      const previous = out[route] ?? { array_buffers_mb: 0, rss_mb: 0 };
      out[route] = {
        array_buffers_mb: previous.array_buffers_mb + megabytes(Number(value?.array_buffers ?? 0)),
        rss_mb: previous.rss_mb + megabytes(Number(value?.rss ?? 0)),
      };
    }
  }
  return out;
}

/**
 * The profiler's own state, published by the preload on a global. Kept separate
 * from the route counters because it answers a different question: not where the
 * memory went, but whether the thing that would tell us is running at all.
 */
export type ProfilerState = {
  armed: boolean;
  reason?: string;
  trigger_mb?: number;
  heap_limit_mb?: number;
  check_interval_ms?: number;
  heap_used_mb?: number;
  at?: string;
};

export function profilerState(): ProfilerState {
  const state = (globalThis as { [key: symbol]: unknown })[Symbol.for("trackmcp.profiler")];
  if (state && typeof state === "object") return state as ProfilerState;
  return { armed: false, reason: "preload did not report" };
}
