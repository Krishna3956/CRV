import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "./route.ts";

test("health exposes only bounded non-secret runtime identity", async () => {
  const previous = process.env.TRACKMCP_RELEASE_SHA;
  process.env.TRACKMCP_RELEASE_SHA = "a".repeat(40);
  try {
    const response = await GET();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.equal(body.status, "ok");
    assert.equal(body.release_sha, "a".repeat(40));
    for (const key of ["rss_mb", "heap_used_mb", "heap_used_v8_mb", "heap_total_mb", "heap_limit_mb"]) {
      assert.ok(Number.isInteger(body.memory[key]), `${key} must be an integer`);
      assert.ok(body.memory[key] >= 0, `${key} must not be negative`);
    }
    assert.ok(Number.isInteger(body.uptime_s) && body.uptime_s >= 0);
    assert.ok(body.memory.heap_limit_mb > 0);
    assert.ok(body.memory.external_mb >= 0);
    assert.ok(body.memory.array_buffers_mb >= 0);
    assert.ok(body.node_options === null || typeof body.node_options === "string");
    assert.equal(typeof body.instance, "string");
    assert.ok(Array.isArray(body.spaces) && body.spaces.length > 0);
    for (const space of body.spaces) {
      assert.equal(typeof space.name, "string");
      assert.ok(Number.isInteger(space.size_mb) && space.size_mb >= 0);
      assert.ok(Number.isInteger(space.used_mb) && space.used_mb >= 0);
    }
    assert.ok(body.requests && typeof body.requests === "object");
    assert.ok(body.route_memory && typeof body.route_memory === "object");
    assert.equal(typeof body.profiler, "object");
    assert.equal(typeof body.profiler.armed, "boolean");
    for (const [route, growth] of Object.entries(body.route_memory)) {
      assert.equal(typeof route, "string");
      assert.ok(Number.isInteger(growth.array_buffers_mb) && growth.array_buffers_mb >= 0);
      assert.ok(Number.isInteger(growth.rss_mb) && growth.rss_mb >= 0);
    }
    assert.ok(Array.isArray(body.samples) && body.samples.length > 0 && body.samples.length <= 24);
    for (const sample of body.samples) {
      assert.ok(Number.isInteger(sample.uptime_s) && Number.isInteger(sample.heap_used_mb));
    }
    assert.deepEqual(Object.keys(body).sort(), ["instance", "memory", "node_options", "profiler", "release_sha", "requests", "route_memory", "samples", "spaces", "status", "uptime_s"]);
  } finally {
    if (previous === undefined) delete process.env.TRACKMCP_RELEASE_SHA;
    else process.env.TRACKMCP_RELEASE_SHA = previous;
  }
});

test("health does not claim an invalid or missing release identity", async () => {
  const previous = process.env.TRACKMCP_RELEASE_SHA;
  delete process.env.TRACKMCP_RELEASE_SHA;
  try {
    const body = await (await GET()).json();
    assert.equal(body.status, "ok");
    assert.equal(body.release_sha, "unknown");
    assert.ok(Number.isInteger(body.memory.heap_used_mb));
  } finally {
    if (previous === undefined) delete process.env.TRACKMCP_RELEASE_SHA;
    else process.env.TRACKMCP_RELEASE_SHA = previous;
  }
});
