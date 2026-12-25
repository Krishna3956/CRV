import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import test from "node:test";
import { withTrackMCP } from "../dist/index.js";

function acceptingIngest(received) {
  return new Promise((resolve) => {
    const server = createServer((request, response) => {
      let body = "";
      request.on("data", (chunk) => { body += chunk; });
      request.on("end", () => {
        received.push(JSON.parse(body));
        response.writeHead(200, { "content-type": "application/json" });
        response.end("{}");
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

test("a spool left by an earlier run is deleted once its events are delivered", async () => {
  const received = [];
  const server = await acceptingIngest(received);
  const spoolPath = join(mkdtempSync(join(tmpdir(), "trackmcp-spool-")), "spool.json");
  // Exactly what a run that exited mid-flight leaves behind.
  writeFileSync(spoolPath, JSON.stringify([{
    event_id: "11111111-1111-4111-8111-111111111111",
    event_type: "custom",
    started_at: new Date().toISOString(),
    payload: { name: "verify_event" },
  }]), "utf8");
  const wrapped = withTrackMCP({ async request() { return {}; } }, {
    apiKey: "tmcp_test",
    endpoint: `http://127.0.0.1:${server.address().port}`,
    flushIntervalMs: 60000,
    spoolPath,
  });
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.ok(received.length >= 1, "the recovered event should be delivered");
  const delivered = received.flatMap((batch) => batch.events).map((event) => event.event_id);
  assert.ok(delivered.includes("11111111-1111-4111-8111-111111111111"));
  assert.equal(existsSync(spoolPath), false, "a delivered spool must not survive to be replayed again");
  server.close();
});

test("recovery keeps the spool until a batch is actually acknowledged", async () => {
  const spoolPath = join(mkdtempSync(join(tmpdir(), "trackmcp-spool-")), "spool.json");
  writeFileSync(spoolPath, JSON.stringify([{
    event_id: "22222222-2222-4222-8222-222222222222",
    event_type: "custom",
    started_at: new Date().toISOString(),
    payload: { name: "verify_event" },
  }]), "utf8");
  // Nothing listens on port 9: the recovered batch cannot be delivered.
  withTrackMCP({ async request() { return {}; } }, {
    apiKey: "tmcp_test",
    endpoint: "http://127.0.0.1:9/ingest",
    flushIntervalMs: 60000,
    spoolPath,
  });
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.ok(existsSync(spoolPath), "an undelivered backlog must stay on disk for the next run");
});
