import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

/* A short-lived script used to lose its events. The flush interval is unref'd,
   so nothing held the process open, and an immediate exit delivered nothing
   while the same run with an eight-second wait delivered everything. This
   exercises the real exit path: a child process that queues one event and ends
   on its own, with no explicit flush. */

const distEntry = new URL("../dist/index.js", import.meta.url).href;

test("an event queued by a script that exits immediately is still delivered", async () => {
  const received = [];
  const ingest = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      received.push(body);
      response.writeHead(202);
      response.end();
    });
  });
  await new Promise((resolve) => ingest.listen(0, "127.0.0.1", resolve));
  const endpoint = `http://127.0.0.1:${ingest.address().port}/api/ingest`;

  const dir = await mkdtemp(join(tmpdir(), "trackmcp-exit-flush-"));
  const script = join(dir, "child.mjs");
  await writeFile(
    script,
    `import { TrackMCPClient } from ${JSON.stringify(distEntry)};
const client = new TrackMCPClient({
  apiKey: "tmcp_exit_flush_test",
  endpoint: process.env.TRACKMCP_TEST_ENDPOINT,
  service: "exit-flush-test",
  environment: "production",
  flushIntervalMs: 60000,
});
client.track("tool_call", { tool_name: "add", mcp_method: "tools/call" });
`,
    "utf8",
  );

  try {
    const child = spawn(process.execPath, [script], {
      env: { ...process.env, TRACKMCP_TEST_ENDPOINT: endpoint },
      stdio: "ignore",
    });
    const code = await new Promise((resolve) => child.on("exit", resolve));
    assert.equal(code, 0);
    // The delivery happens during exit; give the socket a moment to land.
    const deadline = Date.now() + 5000;
    while (received.length === 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.equal(received.length, 1, "the exiting script must deliver its queued event");
    const payload = JSON.parse(received[0]);
    assert.equal(payload.events.length, 1);
    assert.equal(payload.events[0].payload.name, "tool_call");
  } finally {
    await new Promise((resolve) => ingest.close(resolve));
  }
});
