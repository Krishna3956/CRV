import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isBlocked } from "./blocked.ts";

/* A submission that the form accepted, confirmed to the submitter as live, and
   then filtered out of every view because its repository name happened to be on
   the blocklist. bitpont/mcp-server, 27 Dec 2026: repo_name "mcp-server" is on
   the list, so /tool/bitpont--mcp-server served 404 for 34 hours and the row
   never appeared on /new. */

test("a repository name on the list is still blocked for approved rows", () => {
  assert.equal(isBlocked("mcp-server"), true);
  assert.equal(isBlocked("mcp-server", { status: "approved" }), true);
  assert.equal(isBlocked("MCP-Server", { status: "approved" }), true);
});

test("a pending submission is never hidden by a name match", () => {
  assert.equal(isBlocked("mcp-server", { status: "pending" }), false);
  assert.equal(isBlocked("mcp-proxy", { status: "pending" }), false);
});

test("names not on the list are unaffected", () => {
  assert.equal(isBlocked("some-other-mcp"), false);
  assert.equal(isBlocked("some-other-mcp", { status: "approved" }), false);
  assert.equal(isBlocked(null), false);
  assert.equal(isBlocked(undefined, { status: "pending" }), false);
});

test("every read that filters the catalog passes the row status", () => {
  const queries = readFileSync(new URL("./queries.ts", import.meta.url), "utf8");
  assert.equal(/isBlocked\(t\.repo_name\)/.test(queries), false);
  assert.equal(/isBlocked\(row\.repo_name\)/.test(queries), false);
  assert.equal(/isBlocked\(r\.repo_name\)/.test(queries), false);
  assert.match(queries, /isBlocked\(t\.repo_name, \{ status: t\.status \}\)/);
});
