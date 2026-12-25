import assert from "node:assert/strict";
import test from "node:test";
import { collectDegradedReads, isHandledSchemaMismatch } from "./read-degradation.ts";

test("a missing table or column is a handled degradation, not a failure", () => {
  assert.equal(isHandledSchemaMismatch({ code: "42P01", message: 'relation "x" does not exist' }), true);
  assert.equal(isHandledSchemaMismatch({ code: "42703", message: 'column "x" does not exist' }), true);
  assert.equal(isHandledSchemaMismatch({ code: "PGRST205", message: "Could not find the table 'public.x' in the schema cache" }), true);
  assert.equal(isHandledSchemaMismatch({ code: null, message: "could not find the column" }), true);
});

test("a read that could not complete is never treated as handled", () => {
  assert.equal(isHandledSchemaMismatch({ code: "08006", message: "connection failure" }), false);
  assert.equal(isHandledSchemaMismatch({ code: "57014", message: "canceling statement due to statement timeout" }), false);
  assert.equal(isHandledSchemaMismatch({ code: null, message: "TypeError: fetch failed" }), false);
  assert.equal(isHandledSchemaMismatch(null), false);
  assert.equal(isHandledSchemaMismatch(undefined), false);
});

test("only the unhandled reads are named, so an error response stays specific", () => {
  const degraded = collectDegradedReads([
    ["history", { code: "42703", message: 'column "account_identity_version" does not exist' }],
    ["refresh_jobs", { code: "57014", message: "canceling statement due to statement timeout" }],
    ["entity_reads", null],
    ["durable_facts", { code: "08006", message: "connection failure" }],
  ]);
  assert.deepEqual(degraded, ["refresh_jobs", "durable_facts"]);
});
