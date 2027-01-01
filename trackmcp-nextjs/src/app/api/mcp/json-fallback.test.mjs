import assert from "node:assert/strict";
import test from "node:test";

// Mirrors the helper in route.ts. Kept as a copy so the behaviour can be tested
// without booting the MCP server.
function singleMessageFromEventStream(body) {
  const payloads = [];
  for (const block of body.split(/\r?\n\r?\n/)) {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n")
      .trim();
    if (data) payloads.push(data);
  }
  if (payloads.length === 0) return null;
  try {
    return JSON.parse(payloads[payloads.length - 1]);
  } catch {
    return null;
  }
}

test("extracts the response from a single event", () => {
  const body = 'event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"ok":true}}\n\n';
  assert.deepEqual(singleMessageFromEventStream(body), { jsonrpc: "2.0", id: 1, result: { ok: true } });
});

test("takes the last message when a notification precedes it", () => {
  const body = 'event: message\ndata: {"jsonrpc":"2.0","method":"notifications/message"}\n\nevent: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"tools":[]}}\n\n';
  assert.deepEqual(singleMessageFromEventStream(body), { jsonrpc: "2.0", id: 2, result: { tools: [] } });
});

test("returns null for a body with no data frames", () => {
  assert.equal(singleMessageFromEventStream(""), null);
  assert.equal(singleMessageFromEventStream("event: ping\n\n"), null);
});

test("returns null rather than throwing on malformed JSON", () => {
  assert.equal(singleMessageFromEventStream('data: {"broken"\n\n'), null);
});

test("preserves multi-line data payloads", () => {
  const body = 'data: {"jsonrpc":"2.0",\ndata: "id":3,"result":{"a":1}}\n\n';
  assert.deepEqual(singleMessageFromEventStream(body), { jsonrpc: "2.0", id: 3, result: { a: 1 } });
});
