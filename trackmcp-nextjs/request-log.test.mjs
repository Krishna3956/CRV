import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import { routeOf, summarizeProfile } from "./request-log.mjs";

async function withServer(run) {
  const server = http.createServer((_request, response) => {
    response.writeHead(204, { "content-type": "text/plain" });
    response.end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    await run(port);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function captureStdout() {
  // Only complete lines that start with "{" are kept. The test runner shares
  // this stream, and a single write can land mid-line, so the buffer holds the
  // unfinished tail until its newline arrives instead of parsing half an object.
  const lines = [];
  let pending = "";
  const original = process.stdout.write.bind(process.stdout);
  process.stdout.write = (chunk) => {
    const text = typeof chunk === "string" ? chunk : chunk.toString();
    // The runner writes its own report to this stream. Ignore it unless a
    // partial log line is already waiting, so the two never get glued together.
    if (!pending && !text.trimStart().startsWith("{")) return true;
    pending += text;
    const parts = pending.split("\n");
    pending = parts.pop();
    for (const part of parts) if (part.trim().startsWith("{")) lines.push(part);
    return true;
  };
  return {
    lines,
    restore() {
      process.stdout.write = original;
    },
  };
}

test("a request writes one line with method, route, status and memory deltas", async () => {
  const captured = captureStdout();
  try {
    await withServer(async (port) => {
      await new Promise((resolve, reject) => {
        const request = http.request({ host: "127.0.0.1", port, path: "/dashboard?token=secret#frag" }, (response) => {
          response.resume();
          response.on("end", resolve);
        });
        request.on("error", reject);
        request.end();
      });
    });
  } finally {
    captured.restore();
  }

  const entries = captured.lines.map((line) => JSON.parse(line));

  assert.equal(entries.length, 1, "exactly one line per request");
  const [entry] = entries;
  assert.equal(entry.m, "GET");
  assert.equal(entry.p, "/dashboard", "the query string is not logged");
  assert.equal(entry.s, 204);
  for (const key of ["rss", "heap", "ab", "drss", "dheap", "dab"]) {
    assert.equal(typeof entry[key], "number", `${key} must be a number`);
  }
  assert.ok(Number.isInteger(entry.ms) && entry.ms >= 0);
  assert.equal(JSON.stringify(entry).includes("secret"), false, "no query value in the line");
  assert.ok(Number.isInteger(entry.rid) && entry.rid > 0, "every request carries an id");
  assert.ok(Number.isInteger(entry.inflight) && entry.inflight >= 0, "in-flight count is a number");
  assert.deepEqual(Object.keys(entry).sort(), [
    "ab",
    "dab",
    "dheap",
    "drss",
    "heap",
    "inflight",
    "m",
    "ms",
    "p",
    "rid",
    "rss",
    "s",
    "t",
  ]);
});

test("an arrival and its completion carry the same id, so a hang can be named", async () => {
  const captured = captureStdout();
  try {
    await withServer(async (port) => {
      // Only this request's lines matter; anything captured before it belongs to
      // an earlier test or to the runner itself.
      captured.lines.length = 0;
      await new Promise((resolve, reject) => {
        const request = http.request({ host: "127.0.0.1", port, path: "/api/v1/ingest" }, (response) => {
          response.resume();
          response.on("end", resolve);
        });
        request.on("error", reject);
        request.end();
      });
    });
  } finally {
    captured.restore();
  }

  const entries = captured.lines.map((line) => JSON.parse(line));

  const arrival = entries.find((entry) => entry.ev === "arrival");
  const completion = entries.find((entry) => entry.ev !== "arrival");
  assert.ok(arrival, "the ingest route writes an arrival line");
  assert.ok(completion, "and a completion line");
  assert.equal(arrival.rid, completion.rid, "the two lines share one id");
  assert.equal(arrival.inflight, 1, "the arrival counts itself as in flight");
  assert.equal(completion.inflight, 0, "the completion leaves nothing in flight");
});

test("routeOf strips the query, keeps the path, and caps its length", () => {
  assert.equal(routeOf("/api/v1/events?key=abc"), "/api/v1/events");
  assert.equal(routeOf("/"), "/");
  assert.equal(routeOf(""), "/");
  assert.equal(routeOf(undefined), "/");
  assert.equal(routeOf("/" + "a".repeat(500)).length, 200);
});

test("summarizeProfile reports the largest self-size sites first", () => {
  const profile = {
    callFrame: { functionName: "", url: "node:internal", lineNumber: 0 },
    selfSize: 1024,
    children: [
      { callFrame: { functionName: "getToolsByCategory", url: "file:///app/queries.js", lineNumber: 252 }, selfSize: 3 * 1024 * 1024 },
      { callFrame: { functionName: "withDisplayCategories", url: "file:///app/queries.js", lineNumber: 88 }, selfSize: 1024 * 1024 },
    ],
  };
  const sites = summarizeProfile(profile);
  assert.equal(sites[0].site, "getToolsByCategory /app/queries.js:252");
  assert.equal(sites[0].self_mb, 3);
  assert.equal(sites[1].self_mb, 1);
  assert.equal(sites.length, 3);
});
