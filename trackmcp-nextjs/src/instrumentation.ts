/**
 * Sampling heap profiler for the crash this service has at its heap ceiling.
 *
 * A heap snapshot cannot be used here: it is two to three times the live heap,
 * so a 2 GB heap would need a 4-6 GB file on a 4 GB instance with no way to get
 * it off the box. The sampling profiler is the opposite trade: it samples
 * allocations at a fixed interval, costs a few percent CPU, and produces tens
 * of kilobytes that can be written to the log, where CloudWatch already holds
 * it.
 *
 * It runs from startup, and when the heap crosses 70% of the ceiling it stops
 * and logs the top allocation sites by self size: function, url, line. That is
 * the one fact we do not have - which code allocates the burst that kills the
 * process - and it survives on this instance size.
 */
const SAMPLE_INTERVAL_BYTES = 32768;
const TRIGGER_RATIO = 0.6;
const TOP_SITES = 20;
const CHECK_INTERVAL_MS = 5_000;

type CallFrame = { functionName?: string; url?: string; lineNumber?: number; columnNumber?: number };
type SamplingNode = { callFrame?: CallFrame; selfSize?: number; children?: SamplingNode[] };

function summarize(root: SamplingNode): Array<{ site: string; self_mb: number }> {
  const totals = new Map<string, number>();
  const walk = (node: SamplingNode) => {
    const frame = node.callFrame || {};
    const name = frame.functionName && frame.functionName !== "" ? frame.functionName : "(anonymous)";
    const url = typeof frame.url === "string" ? frame.url.replace(/^file:\/\//, "").slice(-80) : "(native)";
    const site = `${name} ${url}:${frame.lineNumber ?? 0}`;
    totals.set(site, (totals.get(site) || 0) + (node.selfSize || 0));
    for (const child of node.children || []) walk(child);
  };
  walk(root);
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_SITES)
    .map(([site, bytes]) => ({ site, self_mb: Math.round((bytes / (1024 * 1024)) * 100) / 100 }));
}

export function register(): void {
  const runtime = process.env.NEXT_RUNTIME;
  if (runtime !== "nodejs") {
    // Silence here cost us a night: the profiler was deployed, never fired, and
    // there was no way to tell a missing trigger from a profiler that never
    // started. Every early return and every failure now says so in the log.
    console.warn("TrackMCP heap profiler skipped", JSON.stringify({ reason: "not the nodejs runtime", NEXT_RUNTIME: runtime ?? null }));
    return;
  }
  if (process.env.TRACKMCP_HEAP_PROFILE === "false") {
    console.warn("TrackMCP heap profiler skipped", JSON.stringify({ reason: "TRACKMCP_HEAP_PROFILE=false" }));
    return;
  }
  void (async () => {
    try {
      const inspector = await import("node:inspector");
      const v8 = await import("node:v8");
      const session = new inspector.Session();
      session.connect();
      await new Promise<void>((resolve, reject) =>
        session.post("HeapProfiler.enable", (error: Error | null) => (error ? reject(error) : resolve())),
      );
      await new Promise<void>((resolve, reject) =>
        session.post("HeapProfiler.startSampling", { samplingInterval: SAMPLE_INTERVAL_BYTES }, (error: Error | null) =>
          error ? reject(error) : resolve(),
        ),
      );
      const limit = v8.getHeapStatistics().heap_size_limit;
      console.warn(
        "TrackMCP heap profiler armed",
        JSON.stringify({
          sampling_interval_bytes: SAMPLE_INTERVAL_BYTES,
          trigger_ratio: TRIGGER_RATIO,
          trigger_mb: Math.round((limit * TRIGGER_RATIO) / (1024 * 1024)),
          heap_limit_mb: Math.round(limit / (1024 * 1024)),
          check_interval_ms: CHECK_INTERVAL_MS,
        }),
      );
      let reported = false;
      const timer = setInterval(() => {
        if (reported) return;
        try {
          const used = process.memoryUsage().heapUsed;
          const currentLimit = v8.getHeapStatistics().heap_size_limit;
          if (!currentLimit || used < currentLimit * TRIGGER_RATIO) return;
          reported = true;
          session.post("HeapProfiler.stopSampling", (error: Error | null, result?: { profile?: { head?: SamplingNode } }) => {
            if (error) {
              console.warn("TrackMCP heap profile failed", { message: error.message });
              return;
            }
            const head = result?.profile?.head;
            const sites = head ? summarize(head) : [];
            console.warn(
              "TrackMCP heap profile at trigger",
              JSON.stringify({ heap_used_mb: Math.round(used / (1024 * 1024)), heap_limit_mb: Math.round(currentLimit / (1024 * 1024)), sites }),
            );
            clearInterval(timer);
            session.disconnect();
          });
        } catch (error) {
          console.warn("TrackMCP heap profile check failed", { message: error instanceof Error ? error.message : String(error) });
        }
      }, CHECK_INTERVAL_MS);
      if (typeof timer.unref === "function") timer.unref();
    } catch (error) {
      console.warn(
        "TrackMCP heap profiler failed to start",
        JSON.stringify({ message: error instanceof Error ? error.message : String(error), NEXT_RUNTIME: runtime ?? null }),
      );
    }
  })();
}
