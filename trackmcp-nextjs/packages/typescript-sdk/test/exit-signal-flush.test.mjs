import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

/* A host stops an MCP server with SIGTERM and a developer with SIGINT. Both
   must deliver the queue before the process ends. When the ingest endpoint is
   down for longer than the process lives, the queue must survive the exit
   instead of dying with it: the events are persisted and the next run
   delivers them. SIGKILL cannot be covered, and nothing here pretends it is. */

const distEntry = new URL("../dist/index.js", import.meta.url).href;

function listen(handler) {
  return new Promise((resolve) => {
    const server = createServer(handler);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function writeChild(dir, { events, spoolPath, exitFlushTimeoutMs, stayAliveMs = 30_000 }) {
  const script = join(dir, `child-${Math.random().toString(16).slice(2)}.mjs`);
  await writeFile(
    script,
    `import { TrackMCPClient } from ${JSON.stringify(distEntry)};
const client = new TrackMCPClient({
  apiKey: "tmcp_signal_flush_test",
  endpoint: process.env.TRACKMCP_TEST_ENDPOINT,
  service: "exit-signal-test",
  environment: "production",
  flushIntervalMs: 60000,
  spoolPath: process.env.TRACKMCP_TEST_SPOOL,
  exitFlushTimeoutMs: ${Number(exitFlushTimeoutMs)},
});
for (let index = 0; index < ${Number(events)}; index += 1) client.track("tool_call", { tool_name: "add", mcp_method: "tools/call", index });
process.stdout.write("ready\\n");
// A real server keeps running; the test signals it once it has queued events.
setTimeout(() => process.exit(0), ${Number(stayAliveMs)}).unref();
setInterval(() => {}, 1000);
`,
    "utf8",
  );
  return script;
}

function runChild(script, env) {
  const child = spawn(process.execPath, [script], {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const stdout = [];
  const stderr = [];
  child.stdout.on("data", (chunk) => stdout.push(String(chunk)));
  child.stderr.on("data", (chunk) => stderr.push(String(chunk)));
  const exited = new Promise((resolve) => child.on("exit", (code) => resolve(code)));
  return { child, exited, stdout, stderr };
}

test("SIGTERM delivers the queue before the process exits", async () => {
  const received = [];
  const ingest = await listen((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      received.push(JSON.parse(body));
      response.writeHead(202);
      response.end();
    });
  });
  const endpoint = `http://127.0.0.1:${ingest.address().port}/api/ingest`;
  const dir = await mkdtemp(join(tmpdir(), "trackmcp-sigterm-"));
  const script = await writeChild(dir, { events: 3, spoolPath: false, exitFlushTimeoutMs: 2000 });
  try {
    const { child, exited, stdout } = runChild(script, { TRACKMCP_TEST_ENDPOINT: endpoint });
    const readyDeadline = Date.now() + 10_000;
    while (!stdout.join("").includes("ready") && Date.now() < readyDeadline) await new Promise((resolve) => setTimeout(resolve, 25));
    assert.ok(stdout.join("").includes("ready"), "child must queue its events before the signal");
    child.kill("SIGTERM");
    const code = await exited;
    assert.equal(code, 143, "SIGTERM exit code");
    const deadline = Date.now() + 5000;
    while (received.length === 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 25));
    const delivered = received.flatMap((batch) => batch.events ?? []);
    assert.equal(delivered.length, 3, "every queued event must be delivered on SIGTERM");
  } finally {
    ingest.close();
  }
});

test("SIGINT delivers the queue before the process exits", async () => {
  const received = [];
  const ingest = await listen((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      received.push(JSON.parse(body));
      response.writeHead(202);
      response.end();
    });
  });
  const endpoint = `http://127.0.0.1:${ingest.address().port}/api/ingest`;
  const dir = await mkdtemp(join(tmpdir(), "trackmcp-sigint-"));
  const script = await writeChild(dir, { events: 2, spoolPath: false, exitFlushTimeoutMs: 2000 });
  try {
    const { child, exited, stdout } = runChild(script, { TRACKMCP_TEST_ENDPOINT: endpoint });
    const readyDeadline = Date.now() + 10_000;
    while (!stdout.join("").includes("ready") && Date.now() < readyDeadline) await new Promise((resolve) => setTimeout(resolve, 25));
    assert.ok(stdout.join("").includes("ready"), "child must queue its events before the signal");
    child.kill("SIGINT");
    const code = await exited;
    assert.equal(code, 130, "SIGINT exit code");
    const deadline = Date.now() + 5000;
    while (received.length === 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 25));
    const delivered = received.flatMap((batch) => batch.events ?? []);
    assert.equal(delivered.length, 2, "every queued event must be delivered on SIGINT");
  } finally {
    ingest.close();
  }
});

test("an ingest outage longer than the process persists the queue and the next run delivers it", async () => {
  const outage = await listen((request, response) => {
    request.on("data", () => {});
    request.on("end", () => {
      response.writeHead(503, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "unavailable" }));
    });
  });
  const outageEndpoint = `http://127.0.0.1:${outage.address().port}/api/ingest`;
  const dir = await mkdtemp(join(tmpdir(), "trackmcp-outage-"));
  const spoolPath = join(dir, "spool.json");
  // The child must finish its failing delivery attempt and write the spool
  // inside this window. At 2000ms a loaded CI runner sometimes SIGKILLed the
  // child mid-persist, which failed this assertion intermittently while the
  // behaviour under test was correct. The assertion is unchanged; the window
  // now has room for the write it is asserting on.
  const script = await writeChild(dir, { events: 4, spoolPath, exitFlushTimeoutMs: 8000 });
  try {
    const { child, exited, stdout, stderr } = runChild(script, { TRACKMCP_TEST_ENDPOINT: outageEndpoint, TRACKMCP_TEST_SPOOL: spoolPath });
    const readyDeadline = Date.now() + 10_000;
    while (!stdout.join("").includes("ready") && Date.now() < readyDeadline) await new Promise((resolve) => setTimeout(resolve, 25));
    assert.ok(stdout.join("").includes("ready"), "child must queue its events before the signal");
    child.kill("SIGTERM");
    const code = await exited;
    assert.equal(code, 143, "SIGTERM exit code");
    assert.ok(existsSync(spoolPath), "an undeliverable queue must be persisted, not lost");
    const spooled = JSON.parse(await readFile(spoolPath, "utf8"));
    // Exactly once, not at least once: a spool that carries a batch twice still
    // delivers a plausible-looking number, which is worse than losing it.
    assert.equal(spooled.length, 4, `every undelivered event must be persisted exactly once, got ${spooled.length}`);
    assert.match(stderr.join(""), /4 telemetry event\(s\) were still queued when the process exited/, "the failure must be reported, not silent");

    // The outage ends. The next process with the same key and endpoint starts,
    // recovers the spool, and delivers what the previous run could not.
    const received = [];
    const healthy = await listen((request, response) => {
      let body = "";
      request.on("data", (chunk) => (body += chunk));
      request.on("end", () => {
        received.push(JSON.parse(body));
        response.writeHead(202);
        response.end();
      });
    });
    try {
      const healthyEndpoint = `http://127.0.0.1:${healthy.address().port}/api/ingest`;
      const recoveryScript = join(dir, "recovery.mjs");
      await writeFile(
        recoveryScript,
        `import { TrackMCPClient } from ${JSON.stringify(distEntry)};
const client = new TrackMCPClient({
  apiKey: "tmcp_signal_flush_test",
  endpoint: process.env.TRACKMCP_TEST_ENDPOINT,
  service: "exit-signal-test",
  environment: "production",
  flushIntervalMs: 60000,
  spoolPath: process.env.TRACKMCP_TEST_SPOOL,
  exitFlushTimeoutMs: 2000,
});
const diagnostics = client.getDiagnostics();
process.stdout.write(JSON.stringify({ recoveredEvents: diagnostics.recoveredEvents, queuedEvents: diagnostics.queuedEvents }) + "\\n");
`,
        "utf8",
      );
      const recovery = runChild(recoveryScript, { TRACKMCP_TEST_ENDPOINT: healthyEndpoint, TRACKMCP_TEST_SPOOL: spoolPath });
      const recoveryCode = await recovery.exited;
      assert.equal(recoveryCode, 0);
      const summary = JSON.parse(recovery.stdout.join("").trim().split("\n").pop());
      assert.equal(summary.recoveredEvents, 4, `the next run must recover each event exactly once, got ${summary.recoveredEvents}`);
      const deadline = Date.now() + 15_000;
      while (received.flatMap((batch) => batch.events ?? []).length < 4 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 25));
      const delivered = received.flatMap((batch) => batch.events ?? []);
      assert.equal(delivered.length, 4, "recovered events must be delivered");
      assert.equal(existsSync(spoolPath), false, "a delivered spool is cleared");
    } finally {
      healthy.close();
    }
  } finally {
    outage.close();
  }
});
