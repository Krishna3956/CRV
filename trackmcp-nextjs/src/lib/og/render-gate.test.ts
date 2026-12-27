import assert from "node:assert/strict";
import test from "node:test";
import {
  OG_RENDER_CONCURRENCY,
  OG_RENDER_QUEUE_LIMIT,
  OgRenderQueueFullError,
  ogRenderState,
  withOgRenderSlot,
} from "./render-gate.ts";

/* A cold Open Graph render costs tens of megabytes and does not give them back,
   so the only thing standing between a crawler and the heap ceiling is this
   bound. These tests hold the bound in place: concurrency never exceeds the
   limit, the queue rejects past its depth instead of growing, and a failed
   render still releases its slot. */

test("concurrent renders never exceed the limit", async () => {
  let running = 0;
  let peak = 0;
  const work = Array.from({ length: OG_RENDER_CONCURRENCY * 4 }, () =>
    withOgRenderSlot(async () => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 10));
      running -= 1;
    }),
  );
  await Promise.all(work);
  assert.ok(peak <= OG_RENDER_CONCURRENCY, `peak concurrency ${peak} exceeded ${OG_RENDER_CONCURRENCY}`);
  assert.deepEqual(ogRenderState(), { active: 0, waiting: 0 });
});

test("a queue past its limit fails fast instead of parking the request", async () => {
  const held: Array<() => void> = [];
  const running = Array.from({ length: OG_RENDER_CONCURRENCY }, () =>
    withOgRenderSlot(() => new Promise<void>((resolve) => held.push(resolve))),
  );
  const queued = Array.from({ length: OG_RENDER_QUEUE_LIMIT }, () =>
    withOgRenderSlot(async () => undefined),
  );
  await assert.rejects(
    withOgRenderSlot(async () => undefined),
    (error: unknown) => error instanceof OgRenderQueueFullError,
  );
  for (const release of held) release();
  await Promise.all([...running, ...queued]);
  assert.deepEqual(ogRenderState(), { active: 0, waiting: 0 });
});

test("a throwing render still releases its slot", async () => {
  await assert.rejects(
    withOgRenderSlot(async () => {
      throw new Error("render failed");
    }),
    /render failed/,
  );
  assert.deepEqual(ogRenderState(), { active: 0, waiting: 0 });
});
