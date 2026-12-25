import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../..");
const routePath = resolve(root, "src/app/api/repository/withdraw/route.ts");
const submitPath = resolve(root, "src/app/api/repository/submit/route.ts");
const clientPath = resolve(root, "src/components/repository/SubmitClient.tsx");

test("withdrawal requires a token bound to the listing", async () => {
  const route = await readFile(routePath, "utf8");
  assert.match(route, /verifyWithdrawalToken\(listingId, token\)/);
  assert.match(route, /This withdrawal link is not valid for that listing\.", 403\)/);
  assert.match(route, /UUID_RE\.test\(listingId\)/);
  // The token is the only proof: no session is required or accepted here.
  assert.doesNotMatch(route, /checkOperator/);
});

test("withdrawal archives the listing through the same audited path as the operator route", async () => {
  const route = await readFile(routePath, "utf8");
  assert.match(route, /archiveListing\(admin, row, \{/);
  assert.match(route, /action: "withdrawal"/);
  assert.doesNotMatch(route, /\.delete\(/);
});

test("the submit response issues the listing id and a withdrawal token", async () => {
  const submit = await readFile(submitPath, "utf8");
  assert.match(submit, /\.select\("id"\)/);
  assert.match(submit, /withdrawal_token: insertedId \? withdrawalToken\(insertedId\) : null/);
  assert.match(submit, /listing_id: insertedId \|\| null/);
});

test("the confirmation screen offers the submitter a way out", async () => {
  const client = await readFile(clientPath, "utf8");
  assert.match(client, /\/api\/repository\/withdraw/);
  assert.match(client, /Remove this listing/);
  assert.match(client, /withdrawal_token/);
});

test("the email field says what the form does and nothing about email", async () => {
  const client = await readFile(clientPath, "utf8");
  // Neither promise nor denial: whether a submitter gets mail depends on
  // pipelines outside this app, so the field claims nothing either way.
  assert.doesNotMatch(client, /We(?:&apos;|')ll send you updates and confirmation/);
  assert.doesNotMatch(client, /confirmation email/i);
  assert.doesNotMatch(client, /we(?:&apos;|')ll email you/i);
  assert.match(client, /Only used to reach you about this listing\. Your listing goes live the moment you submit\./);
});
