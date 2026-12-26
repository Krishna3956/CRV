/**
 * Liveness only. Nothing else.
 *
 * The platform's health check used to point at a documentation page. When that
 * page stopped finishing - 88% of probes in one hour produced no completion
 * line, on instances that answered every other route in twenty milliseconds -
 * the platform replaced instance after instance over a page that no user had
 * asked for. A liveness probe has to answer the one question it is asked: is
 * this process able to serve a request.
 *
 * So this route imports nothing, reads nothing, awaits nothing and touches no
 * filesystem or network. It is prerendered at build time and served as a static
 * asset, which means there is no code path in it that can hang, block, or fail
 * slowly under load. Readiness - the database, the caches, the integrations -
 * stays on /api/health, where a slow answer is information rather than a reason
 * to kill a healthy process.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response("ok\n", {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
