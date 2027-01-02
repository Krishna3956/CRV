import assert from "node:assert/strict";
import test from "node:test";

// Mirrors the helpers in route.ts. Kept as copies so the behaviour can be
// tested without booting the MCP server.
const ACCEPTS_EVENT_STREAM = /text\/event-stream/i;
const ACCEPTS_JSON = /application\/json/i;
const ACCEPTS_ANY = /(\*\/\*|application\/\*)/i;

function planFor(method, accept) {
  if (method !== "POST") return "passthrough";
  const wantsStream = ACCEPTS_EVENT_STREAM.test(accept);
  const wantsJson = ACCEPTS_JSON.test(accept) || ACCEPTS_ANY.test(accept) || accept.trim() === "";
  if (wantsStream === wantsJson) return "passthrough";
  return wantsJson ? "json" : "stream";
}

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

test("the spec's header pair streams, unchanged", () => {
  assert.equal(planFor("POST", "application/json, text/event-stream"), "passthrough");
  assert.equal(planFor("POST", "text/event-stream, application/json"), "passthrough");
});

test("json-only clients get a single JSON response", () => {
  assert.equal(planFor("POST", "application/json"), "json");
  assert.equal(planFor("POST", "application/json;q=0.9"), "json");
});

test("wildcard and missing Accept headers are treated as json clients", () => {
  assert.equal(planFor("POST", "*/*"), "json");
  assert.equal(planFor("POST", "application/*"), "json");
  assert.equal(planFor("POST", ""), "json");
  assert.equal(planFor("POST", "   "), "json");
});

test("stream-only clients keep the stream instead of a 406", () => {
  assert.equal(planFor("POST", "text/event-stream"), "stream");
});

test("a client that accepts neither media type is left to the transport", () => {
  assert.equal(planFor("POST", "text/html"), "passthrough");
  assert.equal(planFor("POST", "image/png"), "passthrough");
});

test("GET and DELETE are never replayed", () => {
  assert.equal(planFor("GET", "application/json"), "passthrough");
  assert.equal(planFor("DELETE", ""), "passthrough");
});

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
