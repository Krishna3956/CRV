import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { installGracefulDrain } from "./lib/graceful-drain.mjs";

/* App Runner sends SIGTERM before replacing an instance. The standalone server
   exits on it immediately, dropping every in-flight request - the 502 a
   customer sees during a deploy or a scale-down. These tests pin the drain:
   stop accepting, close idle sockets, wait for in-flight work, and never wait
   longer than the bound. */

function stubServer({ closeDelayMs = 0, neverCloses = false } = {}) {
  const state = { closed: false, idleClosed: false };
  const server = {
    close(cb) {
      state.closed = true;
      if (neverCloses) return;
      setTimeout(() => cb && cb(), closeDelayMs);
    },
    closeIdleConnections() {
      state.idleClosed = true;
    },
  };
  return { server, state };
}

test("drains in-flight work and exits 0 once connections close", async () => {
  const { server, state } = stubServer({ closeDelayMs: 5 });
  const exits = [];
  const logs = [];
  const drain = installGracefulDrain({ getServer: () => server, timeoutMs: 500, exit: (c) => exits.push(c), log: (m) => logs.push(m) });

  await drain.shutdown("SIGTERM");

  assert.equal(state.idleClosed, true, "idle keep-alive sockets must be closed so the load balancer moves on");
  assert.equal(state.closed, true);
  assert.deepEqual(exits, [0]);
  assert.equal(drain.draining(), true);
  assert.match(logs.join("\n"), /drain started: SIGTERM/);
});

test("a hung request cannot hold the instance past the deadline", async () => {
  const { server } = stubServer({ neverCloses: true });
  const exits = [];
  const drain = installGracefulDrain({ getServer: () => server, timeoutMs: 20, exit: (c) => exits.push(c), log: () => {} });

  drain.shutdown("SIGTERM");
  await new Promise((resolve) => setTimeout(resolve, 60));

  assert.deepEqual(exits, [0], "the deadline must end the drain");
});

test("a second signal exits immediately", async () => {
  const { server } = stubServer({ neverCloses: true });
  const exits = [];
  const drain = installGracefulDrain({ getServer: () => server, timeoutMs: 5000, exit: (c) => exits.push(c), log: () => {} });

  drain.shutdown("SIGTERM");
  drain.shutdown("SIGTERM");

  assert.deepEqual(exits, [0]);
});

test("no server yet exits instead of hanging", async () => {
  const exits = [];
  const drain = installGracefulDrain({ getServer: () => null, timeoutMs: 5000, exit: (c) => exits.push(c), log: () => {} });
  await drain.shutdown("SIGTERM");
  assert.deepEqual(exits, [0]);
});

/* The wiring is what makes any of this reachable in production. */
test("the start script runs the draining wrapper", () => {
  const start = readFileSync(new URL("./start-standalone.mjs", import.meta.url), "utf8");
  assert.match(start, /start-standalone-drained\.mjs/);
  assert.equal(/standalone", "server\.js"\)\], \{/.test(start), false, "the raw standalone server must not be spawned directly");
  const wrapper = readFileSync(new URL("./start-standalone-drained.mjs", import.meta.url), "utf8");
  assert.match(wrapper, /installGracefulDrain/);
  assert.match(wrapper, /process\.on\("SIGTERM"/);
  assert.match(wrapper, /captureServer\(http\)/);
});
