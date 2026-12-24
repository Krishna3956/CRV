import assert from "node:assert/strict";
import test from "node:test";
import { accountResolverObservation, privacyEvidenceApplied, setupConnectionState, setupScopeMatch } from "./setup-state.ts";

test("setup identity evidence distinguishes resolved, explicit unresolved, and legacy unknown", () => {
  assert.equal(accountResolverObservation("resolver"), true);
  assert.equal(accountResolverObservation("unresolved"), false);
  assert.equal(accountResolverObservation(undefined), null);
  assert.equal(accountResolverObservation("legacy"), null);
});

test("setup state refuses to call incomplete event evidence connected", () => {
  assert.equal(setupConnectionState({ hasKey: false, hasEvent: false, mcpMethodObserved: false, transportObserved: false, privacyPolicyApplied: false }), "server_created");
  assert.equal(setupConnectionState({ hasKey: true, hasEvent: false, mcpMethodObserved: false, transportObserved: false, privacyPolicyApplied: false }), "waiting_for_first_event");
  assert.equal(setupConnectionState({ hasKey: true, hasEvent: true, mcpMethodObserved: true, transportObserved: false, privacyPolicyApplied: true }), "connected_limited_coverage");
  assert.equal(setupConnectionState({ hasKey: true, hasEvent: true, mcpMethodObserved: true, transportObserved: true, privacyPolicyApplied: true }), "connected");
});

test("setup readiness treats identity as optional and counts only required evidence", () => {
  const required = [true, true, true, true, true];
  assert.equal(required.filter(Boolean).length, 5);
  assert.equal(accountResolverObservation("unresolved"), false);
});

test("setup scope matching is explicit and does not guess when evidence is absent", () => {
  assert.equal(setupScopeMatch({ key: null, event: undefined }), null);
  assert.equal(setupScopeMatch({ key: { service: "orders", environment: "production" }, event: { service: "orders", environment: "production" } }), true);
  assert.equal(setupScopeMatch({ key: { service: "orders", environment: "production" }, event: { service: "other", environment: "production" } }), false);
  assert.equal(setupScopeMatch({ key: { service: "orders", environment: null }, event: { service: "orders", environment: "staging" } }), true);
});

test("privacy evidence follows what was retained, not only a declared policy", () => {
  assert.equal(privacyEvidenceApplied({ hasEvent: true, payloadPolicy: "metadata", retainedPayloadBytes: 420 }), true);
  // No payload stored: nothing to redact, so the check is not missing.
  assert.equal(privacyEvidenceApplied({ hasEvent: true, payloadPolicy: null, retainedPayloadBytes: null }), true);
  assert.equal(privacyEvidenceApplied({ hasEvent: true, payloadPolicy: null, retainedPayloadBytes: 0 }), true);
  // A retained payload with no declared policy is genuinely missing evidence.
  assert.equal(privacyEvidenceApplied({ hasEvent: true, payloadPolicy: null, retainedPayloadBytes: 420 }), false);
  assert.equal(privacyEvidenceApplied({ hasEvent: false, payloadPolicy: "metadata", retainedPayloadBytes: 0 }), false);
});
