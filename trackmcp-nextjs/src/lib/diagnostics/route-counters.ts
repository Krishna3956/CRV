/**
 * Per-instance request counters, bounded by route.
 *
 * The service had a process die at the heap ceiling every half hour while a
 * second instance of the same build sat flat. Totals could not say which
 * instance served what, so this records a count per route: a map keyed by
 * route, capped so it cannot grow with traffic, and nothing per-request is
 * retained.
 */
const MAX_ROUTES = 64;
const counts = new Map<string, number>();

export function recordRoute(route: string): void {
  const key = route.slice(0, 96);
  const current = counts.get(key);
  if (current === undefined && counts.size >= MAX_ROUTES) return;
  counts.set(key, (current ?? 0) + 1);
}

export function routeCounts(): Record<string, number> {
  return Object.fromEntries(counts.entries());
}
