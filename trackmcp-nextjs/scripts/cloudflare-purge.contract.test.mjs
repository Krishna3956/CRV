import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const workflowPath = resolve(root, ".github/workflows/deploy.yml");

test("the deploy purges the marketing cache after the release is confirmed live", async () => {
  const workflow = await readFile(workflowPath, "utf8");
  const identity = workflow.indexOf("Verify running release identity");
  const purge = workflow.indexOf("Purge the Cloudflare cache for the marketing site");
  assert.ok(identity > -1, "release identity check is present");
  assert.ok(purge > -1, "cache purge step is present");
  assert.ok(purge > identity, "the purge runs after the new release is confirmed live");
  assert.match(workflow, /purge_cache/);
  assert.match(workflow, /"hosts":\["trackmcp\.com","www\.trackmcp\.com"\]/);
});

test("a missing Cloudflare credential cannot fail or delay a deploy", async () => {
  const workflow = await readFile(workflowPath, "utf8");
  const step = workflow.slice(workflow.indexOf("Purge the Cloudflare cache for the marketing site"));
  const body = step.slice(0, step.indexOf("- name: Audit runtime safety flags"));
  // Skips cleanly without the credential.
  assert.match(body, /Cloudflare purge skipped/);
  assert.match(body, /exit 0/);
  // A provider failure warns instead of failing the rollout.
  assert.match(body, /::warning::Cloudflare cache purge did not succeed/);
  assert.doesNotMatch(body, /::error::/);
});
