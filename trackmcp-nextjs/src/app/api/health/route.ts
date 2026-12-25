import { getHeapStatistics } from "node:v8";
import { NextResponse } from "next/server.js";

/**
 * Public, credential-free runtime identity for deployment verification.
 * A commit SHA is non-secret release metadata; no configuration or customer
 * data is returned here. Unknown is explicit so an image built outside the
 * release workflow cannot be mistaken for a verified candidate.
 */
export function GET() {
  const releaseSha = process.env.TRACKMCP_RELEASE_SHA;
  // Three integers, no configuration and no customer data. A process that dies
  // at the heap ceiling is otherwise indistinguishable from one that dies in a
  // single request: the only memory evidence today is a GC dump written at the
  // moment of death. Polled over a few minutes these numbers say whether the
  // heap climbs steadily from boot or jumps, which is the difference between a
  // leak and a spike.
  const usage = process.memoryUsage();
  const megabytes = (bytes: number) => Math.round(bytes / (1024 * 1024));
  return NextResponse.json(
    {
      status: "ok",
      release_sha: typeof releaseSha === "string" && /^[0-9a-f]{40}$/.test(releaseSha) ? releaseSha : "unknown",
      memory: {
        rss_mb: megabytes(usage.rss),
        heap_used_mb: megabytes(usage.heapUsed),
        heap_total_mb: megabytes(usage.heapTotal),
        // The ceiling the runtime actually adopted, not the one the service
        // configuration asks for. A process that caps itself below its
        // container is a crash with a config cause, and this is the number
        // that says whether that is happening.
        heap_limit_mb: megabytes(getHeapStatistics().heap_size_limit),
      },
      node_options: typeof process.env.NODE_OPTIONS === "string" ? process.env.NODE_OPTIONS : null,
      uptime_s: Math.round(process.uptime()),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
