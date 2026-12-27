/* Renders are bounded on purpose.

   A cold Open Graph render costs 17 to 30MB of heap and about a second of CPU
   (measured from the origin's own request log), and the memory is not returned
   when the render finishes. Next's incremental cache does not survive a
   restart, so a crawler walking the directory after a restart finds an empty
   cache and asks for one render per slug. Unbounded, those renders stack: five
   in a second and a half added 111MB, the heap kept stepping up, and the
   process aborted at the ceiling - which emptied the cache again. That loop is
   what looked like random restarts every few minutes.

   Two at a time is enough to keep the vCPU busy without stacking buffers, and a
   queue that grows past a small bound fails fast instead of holding a
   connection: a crawler can retry a 503 in a second, but a request parked for
   thirty seconds is a worse experience for a real visitor who happens to open
   the same page. */

export const OG_RENDER_CONCURRENCY = 2;
export const OG_RENDER_QUEUE_LIMIT = 12;

export class OgRenderQueueFullError extends Error {
  constructor() {
    super("Open Graph render queue is full");
    this.name = "OgRenderQueueFullError";
  }
}

type Waiter = { resolve: () => void };

let active = 0;
const waiting: Waiter[] = [];

/** For diagnostics and tests: how many renders are running and how many wait. */
export function ogRenderState(): { active: number; waiting: number } {
  return { active, waiting: waiting.length };
}

/** Run one render inside a slot. Throws OgRenderQueueFullError when the queue
 *  is already at its limit, so the caller can answer immediately instead of
 *  queueing behind a crawl. */
export async function withOgRenderSlot<T>(render: () => Promise<T>): Promise<T> {
  if (active >= OG_RENDER_CONCURRENCY) {
    if (waiting.length >= OG_RENDER_QUEUE_LIMIT) throw new OgRenderQueueFullError();
    await new Promise<void>((resolve) => waiting.push({ resolve }));
  }
  active += 1;
  try {
    return await render();
  } finally {
    active -= 1;
    const next = waiting.shift();
    if (next) next.resolve();
  }
}
