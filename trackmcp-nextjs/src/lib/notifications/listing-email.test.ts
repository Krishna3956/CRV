import assert from "node:assert/strict";
import test from "node:test";
import {
  listingDecisionSubject,
  listingDecisionText,
  sendListingDecisionEmail,
} from "./listing-email.ts";

const approved = {
  decision: "approved" as const,
  repoName: "acme-mcp",
  listingUrl: "https://trackmcp.com/tool/acme--acme-mcp",
};

const removed = { ...approved, decision: "removed" as const };

test("a listing going live is announced with its link and no promise to fix anything", () => {
  assert.equal(listingDecisionSubject(approved), "acme-mcp is live on TrackMCP");
  const text = listingDecisionText(approved);
  assert.match(text, /It's live in the directory:/);
  assert.match(text, /https:\/\/trackmcp\.com\/tool\/acme--acme-mcp/);
  assert.match(text, /I'll take a look/);
  assert.doesNotMatch(text, /I'll fix it/);
  assert.match(text, /Krishna\nFounder, TrackMCP$/);
});

test("a takedown email carries no internal reason", () => {
  assert.equal(listingDecisionSubject(removed), "acme-mcp was removed from TrackMCP");
  const text = listingDecisionText(removed);
  assert.match(text, /We took acme-mcp out of the TrackMCP directory\./);
  assert.match(text, /If you think that is a mistake, reply to this email\./);
  assert.doesNotMatch(text, /duplicate|not an MCP|spam/i);
});

test("an empty or malformed submitter address is skipped instead of failing", async () => {
  let called = false;
  const fetchImpl = (async () => {
    called = true;
    return new Response("{}", { status: 200 });
  }) as unknown as typeof fetch;
  assert.deepEqual(await sendListingDecisionEmail({ to: "", email: removed, idempotencyKey: "k1", fetchImpl }), { sent: false, skipped: "no_recipient" });
  assert.deepEqual(await sendListingDecisionEmail({ to: "  ", email: removed, idempotencyKey: "k1", fetchImpl }), { sent: false, skipped: "no_recipient" });
  assert.deepEqual(await sendListingDecisionEmail({ to: "not-an-address", email: removed, idempotencyKey: "k1", fetchImpl }), { sent: false, skipped: "invalid_recipient" });
  assert.equal(called, false);
});

test("without a sending credential the module reports not_configured and posts nothing", async () => {
  const previous = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  let called = false;
  const fetchImpl = (async () => {
    called = true;
    return new Response("{}", { status: 200 });
  }) as unknown as typeof fetch;
  const result = await sendListingDecisionEmail({ to: "someone@example.com", email: removed, idempotencyKey: "k2", fetchImpl });
  assert.deepEqual(result, { sent: false, skipped: "not_configured" });
  assert.equal(called, false);
  if (previous !== undefined) process.env.RESEND_API_KEY = previous;
});

test("a configured send carries the reviewed wording, the idempotency key and the from address", async () => {
  const previousKey = process.env.RESEND_API_KEY;
  const previousFrom = process.env.TRACKMCP_EMAIL_FROM;
  process.env.RESEND_API_KEY = "test-key";
  delete process.env.TRACKMCP_EMAIL_FROM;
  let seen: { url: string; init: RequestInit } | null = null;
  const fetchImpl = (async (url: string, init: RequestInit) => {
    seen = { url, init };
    return new Response("{}", { status: 200 });
  }) as unknown as typeof fetch;
  const result = await sendListingDecisionEmail({ to: "someone@example.com", email: removed, idempotencyKey: "listing-42-removed", fetchImpl });
  assert.deepEqual(result, { sent: true });
  assert.equal(seen!.url, "https://api.resend.com/emails");
  const headers = seen!.init.headers as Record<string, string>;
  assert.equal(headers["Idempotency-Key"], "listing-42-removed");
  const body = JSON.parse(String(seen!.init.body));
  assert.equal(body.from, "TrackMCP <hey@trackmcp.com>");
  assert.deepEqual(body.to, ["someone@example.com"]);
  assert.equal(body.subject, "acme-mcp was removed from TrackMCP");
  assert.match(body.text, /We took acme-mcp out of the TrackMCP directory\./);
  if (previousKey === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = previousKey;
  if (previousFrom === undefined) delete process.env.TRACKMCP_EMAIL_FROM;
  else process.env.TRACKMCP_EMAIL_FROM = previousFrom;
});

test("a provider error is reported, never thrown", async () => {
  const previousKey = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "test-key";
  const fetchImpl = (async () => new Response("nope", { status: 500 })) as unknown as typeof fetch;
  const result = await sendListingDecisionEmail({ to: "someone@example.com", email: removed, idempotencyKey: "k3", fetchImpl });
  assert.equal(result.sent, false);
  assert.match(String(result.error), /500/);
  if (previousKey === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = previousKey;
});
