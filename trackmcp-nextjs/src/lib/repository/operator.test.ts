import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_OPERATOR_EMAILS, isOperatorEmail, operatorEmails } from "./operator.ts";

test("both of the owner's accounts are operators when nothing is configured", () => {
  delete process.env.TRACKMCP_OPERATOR_EMAILS;
  assert.deepEqual(operatorEmails(), [...DEFAULT_OPERATOR_EMAILS]);
  assert.equal(isOperatorEmail("krishnaatmu@gmail.com"), true);
  assert.equal(isOperatorEmail("krishna.goyal.3956@gmail.com"), true);
  assert.equal(isOperatorEmail("KRISHNA.GOYAL.3956@GMAIL.COM"), true);
  // A third address, including one that looks adjacent, is not an operator.
  assert.equal(isOperatorEmail("krishna.goyal@gmail.com"), false);
  assert.equal(isOperatorEmail("someone.else@example.com"), false);
});

test("a configured list replaces the default and is trimmed", () => {
  process.env.TRACKMCP_OPERATOR_EMAILS = " owner@example.com , second@example.com ";
  assert.deepEqual(operatorEmails(), ["owner@example.com", "second@example.com"]);
  assert.equal(isOperatorEmail("second@example.com"), true);
  assert.equal(isOperatorEmail("krishnaatmu@gmail.com"), false);
  delete process.env.TRACKMCP_OPERATOR_EMAILS;
});

test("a blank configuration never widens the allowlist", () => {
  process.env.TRACKMCP_OPERATOR_EMAILS = "   ,  ";
  assert.deepEqual(operatorEmails(), [...DEFAULT_OPERATOR_EMAILS]);
  assert.equal(isOperatorEmail(""), false);
  assert.equal(isOperatorEmail(null), false);
  assert.equal(isOperatorEmail(undefined), false);
  delete process.env.TRACKMCP_OPERATOR_EMAILS;
});
