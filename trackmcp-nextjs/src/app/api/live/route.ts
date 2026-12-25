export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Liveness for the load balancer, not for people.
//
// This route exists so the App Runner health check has something to ask that
// depends on nothing but the process being up and able to route a request. It
// touches no database, no upstream and no cache, so it cannot fail because a
// dependency is slow, and it cannot pass on a prerendered shell the way a static
// page can. A 200 here means "this instance is alive and answering"; it says
// nothing about whether the dashboard can render, which is what the real
// smoke checks are for.
export async function GET() {
  return Response.json(
    { status: "ok" },
    { headers: { "cache-control": "no-store", "content-type": "application/json" } },
  );
}
