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

/* A wrapper that nothing runs is a wrapper that does nothing. The container
   started server.js directly, so the drain shipped inert while this suite was
   green - the tests proved the wrapper worked, not that anything ran it. Pin
   the production start path itself. */
test("the container starts the drained wrapper, not server.js directly", () => {
  const dockerfile = readFileSync(new URL("../Dockerfile", import.meta.url), "utf8");
  const cmdLine = dockerfile.split("\n").find((line) => line.startsWith("CMD "));
  assert.ok(cmdLine, "the Dockerfile has a CMD");
  assert.match(cmdLine, /scripts\/start-standalone-drained\.mjs/, "the CMD runs the drained wrapper");
  assert.doesNotMatch(cmdLine, /--import \.\/request-log\.mjs server\.js"/, "the CMD does not run server.js directly");
  /* The flags the crash reports depend on. */
  assert.match(cmdLine, /--report-on-fatalerror/);
  assert.match(cmdLine, /--report-directory=\/tmp\/reports/);
  assert.match(cmdLine, /--import \.\/request-log\.mjs/);
  /* And the files the CMD names are in the image. */
  assert.match(dockerfile, /COPY --from=builder \/app\/scripts\/start-standalone-drained\.mjs/);
  assert.match(dockerfile, /COPY --from=builder \/app\/scripts\/lib\/graceful-drain\.mjs/);
});

test("the wrapper finds the server in both layouts", () => {
  const source = readFileSync(new URL("./start-standalone-drained.mjs", import.meta.url), "utf8");
  /* .next/standalone/server.js for a local run, ./server.js in the container. */
  assert.match(source, /distDir, "standalone", "server\.js"/);
  assert.match(source, /path\.resolve\(process\.cwd\(\), "server\.js"\)/);
});

test("the image build keeps the wrapper the CMD runs", () => {
  /* .dockerignore excludes scripts/, so the two files the CMD needs have to be
     re-included or the image build fails before the container ever starts. */
  const ignore = readFileSync(new URL("../.dockerignore", import.meta.url), "utf8");
  assert.match(ignore, /^scripts$/m);
  assert.match(ignore, /^!scripts\/start-standalone-drained\.mjs$/m);
  assert.match(ignore, /^!scripts\/lib\/graceful-drain\.mjs$/m);
});

test("the container entrypoint execs the wrapper so it owns PID 1", () => {
  /* sh -c makes sh PID 1 and sh does not forward SIGTERM to its child, so the
     drain never ran in production while this suite was green. exec is the whole
     difference between a wrapper that drains and one that is killed with the
     shell. */
  const dockerfile = readFileSync(new URL("../Dockerfile", import.meta.url), "utf8");
  const cmdLine = dockerfile.split("\n").find((line) => line.startsWith("CMD "));
  assert.ok(cmdLine, "the Dockerfile has a CMD");
  assert.match(cmdLine, / exec node /, "the CMD execs node so it is PID 1");
  assert.match(cmdLine, /scripts\/start-standalone-drained\.mjs/);
});
