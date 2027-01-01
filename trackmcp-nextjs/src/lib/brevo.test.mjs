import assert from "node:assert/strict";
import test from "node:test";
import {
  describeSubmissionSource,
  formatIstTimestamp,
  isInternalSubmitterEmail,
  notifyBrevoOwnerSubmission,
  syncBrevoRepositorySubmission,
} from "./brevo.ts";

const submission = {
  email: "owner@example.com",
  githubUrl: "https://github.com/example/demo-mcp",
  mcpName: "Demo MCP",
  trackmcpUrl: "https://trackmcp.com/tool/example--demo-mcp",
};

const notification = {
  githubUrl: "https://github.com/example/demo-mcp",
  mcpName: "Demo MCP",
  trackmcpUrl: "https://trackmcp.com/tool/example--demo-mcp",
};

const originalFetch = globalThis.fetch;
const originalEndpoint = process.env.BREVO_SUBMIT_FORM_URL;
const originalNotifyEndpoint = process.env.BREVO_OWNER_NOTIFY_FORM_URL;

test.afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalEndpoint === undefined) delete process.env.BREVO_SUBMIT_FORM_URL;
  else process.env.BREVO_SUBMIT_FORM_URL = originalEndpoint;
  if (originalNotifyEndpoint === undefined) delete process.env.BREVO_OWNER_NOTIFY_FORM_URL;
  else process.env.BREVO_OWNER_NOTIFY_FORM_URL = originalNotifyEndpoint;
});

test("Brevo sync uses the built-in hosted-form endpoint by default", async () => {
  delete process.env.BREVO_SUBMIT_FORM_URL;
  let request;
  globalThis.fetch = async (input, init) => {
    request = { input: String(input), init };
    return new Response(null, { status: 204 });
  };

  assert.deepEqual(await syncBrevoRepositorySubmission(submission), { configured: true, ok: true });
  assert.match(request.input, /^https:\/\/de655c2f\.sibforms\.com\/serve\//);
});

test("Brevo sync sends the expected contact properties when configured", async () => {
  process.env.BREVO_SUBMIT_FORM_URL = "https://example.test/brevo-submit";
  let request;
  globalThis.fetch = async (input, init) => {
    request = { input: String(input), init };
    return new Response(null, { status: 204 });
  };

  assert.deepEqual(await syncBrevoRepositorySubmission(submission), { configured: true, ok: true });
  assert.equal(request.input, process.env.BREVO_SUBMIT_FORM_URL);
  const body = new URLSearchParams(request.init.body);
  assert.equal(body.get("EMAIL"), submission.email);
  assert.equal(body.get("GITHUB_REPO_URL"), submission.githubUrl);
  assert.equal(body.get("MCP_NAME"), submission.mcpName);
  assert.equal(body.get("TRACKMCP_URL"), submission.trackmcpUrl);
});

test("Brevo failure is best-effort and returns without throwing after persistence", async () => {
  process.env.BREVO_SUBMIT_FORM_URL = "https://example.test/brevo-submit";
  globalThis.fetch = async () => { throw new Error("Brevo unavailable"); };

  // The route awaits this only after the Supabase insert succeeds. A relay
  // failure must resolve normally so the saved listing remains successful.
  await assert.doesNotReject(async () => {
    assert.deepEqual(await syncBrevoRepositorySubmission(submission), { configured: true, ok: false });
  });
});

test("owner notification posts the submission to the dedicated relay with browser headers", async () => {
  // The founder copy is off by default now, so this test switches it on: it is
  // testing the relay, not the default.
  process.env.TRACKMCP_FOUNDER_NOTIFY = "on";
  delete process.env.BREVO_OWNER_NOTIFY_FORM_URL;
  let request;
  globalThis.fetch = async (input, init) => {
    request = { input: String(input), init };
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  };

  assert.deepEqual(await notifyBrevoOwnerSubmission(notification), { ok: true });
  assert.match(request.input, /^https:\/\/de655c2f\.sibforms\.com\/serve\//);
  assert.notEqual(request.input, process.env.BREVO_SUBMIT_FORM_URL);
  const body = new URLSearchParams(request.init.body);
  assert.equal(body.get("EMAIL"), "krishna@trackmcp.com");
  assert.equal(body.get("MCP_NAME"), notification.mcpName);
  assert.equal(body.get("GITHUB_REPO_URL"), notification.githubUrl);
  assert.equal(body.get("TRACKMCP_URL"), notification.trackmcpUrl);
  // Brevo drops a bare server-side post: it needs to look like the form's own request.
  assert.match(request.init.headers["User-Agent"], /Mozilla\/5\.0/);
  assert.match(request.init.headers.Accept, /application\/json/);
});

test("owner notification failure never throws", async () => {
  process.env.TRACKMCP_FOUNDER_NOTIFY = "on";
  process.env.BREVO_OWNER_NOTIFY_FORM_URL = "https://example.test/owner-notify";
  globalThis.fetch = async () => { throw new Error("Brevo unavailable"); };

  await assert.doesNotReject(async () => {
    assert.deepEqual(await notifyBrevoOwnerSubmission(notification), { ok: false });
  });
});

test("owner notification reports a rejected post as a failure", async () => {
  process.env.BREVO_OWNER_NOTIFY_FORM_URL = "https://example.test/owner-notify";
  globalThis.fetch = async () => new Response(JSON.stringify({ success: false }), { status: 200 });

  assert.deepEqual(await notifyBrevoOwnerSubmission(notification), { ok: false });
});

test("owner notification carries the submitter details in the body", async () => {
  process.env.BREVO_OWNER_NOTIFY_FORM_URL = "https://example.test/owner-notify";
  const request = {};
  globalThis.fetch = async (input, init) => {
    request.input = String(input);
    request.init = init;
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  };

  const result = await notifyBrevoOwnerSubmission({
    ...notification,
    submitterEmail: "qq331607639@gmail.com",
    discoverySource: "github",
    submittedAt: "2026-12-27T11:53:53.936Z",
  });

  assert.deepEqual(result, { ok: true });
  const body = new URLSearchParams(request.init.body);
  assert.equal(body.get("SUBMITTER_EMAIL"), "qq331607639@gmail.com");
  assert.equal(body.get("SUBMISSION_SOURCE"), "github");
  // 11:53:53Z is 5:23 PM in IST, and the template adds the single IST label.
  assert.equal(body.get("SUBMITTED_AT"), "27 Dec 2026, 5:23 PM");
});

test("owner notification says plainly when a detail is missing", async () => {
  process.env.BREVO_OWNER_NOTIFY_FORM_URL = "https://example.test/owner-notify";
  const request = {};
  globalThis.fetch = async (input, init) => {
    request.input = String(input);
    request.init = init;
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  };

  await notifyBrevoOwnerSubmission({
    ...notification,
    submitterEmail: null,
    discoverySource: describeSubmissionSource({ selfReportedSource: null }),
  });

  const body = new URLSearchParams(request.init.body);
  assert.equal(body.get("SUBMITTER_EMAIL"), "not provided");
  assert.equal(body.get("SUBMISSION_SOURCE"), "not recorded");
});

test("a source fallback is never reported as a real source", () => {
  assert.equal(describeSubmissionSource({ selfReportedSource: null }), "not recorded");
  assert.equal(describeSubmissionSource({ selfReportedSource: "  " }), "not recorded");
  assert.equal(describeSubmissionSource({ selfReportedSource: "github" }), "github");
  assert.equal(
    describeSubmissionSource({ selfReportedSource: "community", selfReportedDetail: "r/mcp" }),
    "community (r/mcp)",
  );
  assert.equal(describeSubmissionSource({ utmSource: "hn" }), "campaign: hn");
  assert.equal(describeSubmissionSource({ referrerHostname: "google.com" }), "google.com");
  // self-reported evidence wins over automatic evidence
  assert.equal(
    describeSubmissionSource({ selfReportedSource: "chatgpt", utmSource: "hn" }),
    "chatgpt",
  );
});

test("timestamps render in IST with one readable label", () => {
  assert.equal(formatIstTimestamp("2026-12-27T11:53:53.936Z"), "27 Dec 2026, 5:23 PM");
  assert.equal(formatIstTimestamp("2026-12-27T18:35:00.000Z"), "28 Dec 2026, 12:05 AM");
  assert.equal(formatIstTimestamp("not a date"), "");
});

test("our own addresses are recognised so they do not ring the owner", () => {
  assert.equal(isInternalSubmitterEmail("krishna@trackmcp.com"), true);
  assert.equal(isInternalSubmitterEmail("Krishna@TrackMCP.com"), true);
  assert.equal(isInternalSubmitterEmail("  ops@trackmcp.com  "), true);
  assert.equal(isInternalSubmitterEmail("someone@mail.trackmcp.com"), true);
  // lookalikes are real submitters and keep their notification
  assert.equal(isInternalSubmitterEmail("someone@trackmcp.com.evil.test"), false);
  assert.equal(isInternalSubmitterEmail("someone@nottrackmcp.com"), false);
  assert.equal(isInternalSubmitterEmail("someone@trackmcp.co"), false);
  assert.equal(isInternalSubmitterEmail("someone@example.com"), false);
  assert.equal(isInternalSubmitterEmail(""), false);
  assert.equal(isInternalSubmitterEmail(null), false);
  assert.equal(isInternalSubmitterEmail(undefined), false);
  assert.equal(isInternalSubmitterEmail("@trackmcp.com"), false);
  assert.equal(isInternalSubmitterEmail("krishna@"), false);
});

test("founder mail is posted for an outside submitter with no switch set", async () => {
  // The switch that used to sit here silenced every submission, not just the
  // rows we create ourselves, so a real submitter stopped reaching the owner.
  // Internal submissions are skipped by the route, which knows the address.
  delete process.env.TRACKMCP_FOUNDER_NOTIFY;
  delete process.env.BREVO_OWNER_NOTIFY_FORM_URL;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  };

  assert.deepEqual(await notifyBrevoOwnerSubmission(notification), { ok: true });
  assert.equal(called, true);
});
