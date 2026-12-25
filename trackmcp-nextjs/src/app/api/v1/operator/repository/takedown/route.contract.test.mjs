import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../../../..");
const routePath = resolve(root, "src/app/api/v1/operator/repository/takedown/route.ts");
const operatorPath = resolve(root, "src/lib/repository/operator-session.ts");
const removePath = resolve(root, "src/lib/repository/remove-listing.ts");

test("the takedown route is gated by the dashboard session, not by an anonymous key", async () => {
  const route = await readFile(routePath, "utf8");
  assert.match(route, /checkOperator\(\)/);
  assert.match(route, /state === "anonymous"\) return jsonError\("Sign in required\.", 401\)/);
  assert.match(route, /state === "signed_in_not_operator"\) return jsonError\("This account cannot remove listings\.", 403\)/);
  // No shared header secret: the only identity this route trusts is the session.
  assert.doesNotMatch(route, /x-trackmcp-admin-key|TRACKMCP_ADMIN_KEY/);
  assert.doesNotMatch(route, /\.delete\(/);
});

test("the operator check treats a missing session or configuration as anonymous", async () => {
  const session = await readFile(operatorPath, "utf8");
  assert.match(session, /auth\.auth\.getUser\(\)/);
  assert.match(session, /catch \{[\s\S]*?return \{ state: "anonymous" \}/);
  assert.match(session, /isOperatorEmail\(email\)/);
  assert.match(session, /state: "signed_in_not_operator"/);
});

test("removing a listing archives the row and writes an audit line with the actor", async () => {
  const remove = await readFile(removePath, "utf8");
  assert.match(remove, /status: "archived"/);
  assert.match(remove, /from\("mcp_tool_listing_audits"\)\.insert/);
  assert.match(remove, /actor,/);
  assert.match(remove, /before_data: listingSnapshot\(row\)/);
  assert.match(remove, /after_data: listingSnapshot\(updated/);
  assert.match(remove, /\.eq\("updated_at", row\.updated_at\)/);
  assert.match(remove, /\.eq\("updated_at", archivedAt\)/);
  assert.doesNotMatch(remove, /submitter_email/);
});

test("a removed listing leaves the page, the directory and the sitemap caches", async () => {
  const remove = await readFile(removePath, "utf8");
  assert.match(remove, /revalidatePath\(`\/tool\/\$\{encodeURIComponent\(listingSlug\(row\)\)\}`, "page"\)/);
  assert.match(remove, /revalidatePath\("\/repository", "page"\)/);
  assert.match(remove, /revalidatePath\("\/tool-sitemap\.xml"\)/);
  assert.match(remove, /revalidatePath\("\/tool-sitemap\/\[shard\]", "page"\)/);
  assert.match(remove, /revalidateTag\("repository-tools", \{ expire: 0 \}\)/);
  assert.match(remove, /revalidateTag\("repository-sitemap", \{ expire: 0 \}\)/);
});

test("an unknown or already removed slug is a 404, never a silent success", async () => {
  const route = await readFile(routePath, "utf8");
  const lookup = await readFile(removePath, "utf8");
  assert.match(route, /if \(!row\) return jsonError\("No listing matches that slug\.", 404\)/);
  // The lookup only sees rows a visitor can reach, so a second request for the
  // same slug cannot archive a different row that shares the repo name.
  assert.match(lookup, /\.in\("status", \["approved", "pending"\]\)/);
});
