import assert from "node:assert/strict";
import test from "node:test";
import { verifyWithdrawalToken, withdrawalToken } from "./withdrawal.ts";

const LISTING = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

test("a withdrawal token only verifies for the listing it was issued for", () => {
  process.env.TRACKMCP_WITHDRAWAL_SECRET = "test-secret";
  const token = withdrawalToken(LISTING);
  assert.ok(token);
  assert.equal(verifyWithdrawalToken(LISTING, token!), true);
  assert.equal(verifyWithdrawalToken(OTHER, token!), false);
  assert.equal(verifyWithdrawalToken(LISTING, "nope"), false);
  assert.equal(verifyWithdrawalToken(LISTING, ""), false);
});

test("rotating the secret invalidates tokens already handed out", () => {
  process.env.TRACKMCP_WITHDRAWAL_SECRET = "first-secret";
  const token = withdrawalToken(LISTING)!;
  process.env.TRACKMCP_WITHDRAWAL_SECRET = "second-secret";
  assert.equal(verifyWithdrawalToken(LISTING, token), false);
});

test("without a server secret no token is issued and nothing verifies", () => {
  delete process.env.TRACKMCP_WITHDRAWAL_SECRET;
  delete process.env.TRACKMCP_DEVICE_KEY_DERIVATION_SECRET;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert.equal(withdrawalToken(LISTING), null);
  assert.equal(verifyWithdrawalToken(LISTING, "anything"), false);
});
