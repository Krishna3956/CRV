import assert from "node:assert/strict";
import test from "node:test";
import { SITEMAP_MIN_DESCRIPTION_CHARS, sitemapDescriptionIsSubstantial } from "./sitemap-eligibility.ts";

test("a listing with no description is not offered for indexing", () => {
  assert.equal(sitemapDescriptionIsSubstantial(null), false);
  assert.equal(sitemapDescriptionIsSubstantial(undefined), false);
  assert.equal(sitemapDescriptionIsSubstantial(""), false);
  assert.equal(sitemapDescriptionIsSubstantial("   \n\t "), false);
});

test("a one-word or placeholder description is not substantial", () => {
  assert.equal(sitemapDescriptionIsSubstantial("MCP server"), false);
  assert.equal(sitemapDescriptionIsSubstantial("TODO"), false);
  assert.equal(sitemapDescriptionIsSubstantial("x".repeat(SITEMAP_MIN_DESCRIPTION_CHARS - 1)), false);
});

test("a short but real description keeps a canonical listing in the sitemap", () => {
  // modelcontextprotocol/servers: short description, full README on the page.
  assert.equal(sitemapDescriptionIsSubstantial("Model Context Protocol Servers"), true);
});

test("a real sentence keeps the listing in the sitemap", () => {
  assert.equal(sitemapDescriptionIsSubstantial("x".repeat(SITEMAP_MIN_DESCRIPTION_CHARS)), true);
  assert.equal(
    sitemapDescriptionIsSubstantial("An MCP server that exposes Postgres tables as read-only tools."),
    true,
  );
  // Surrounding whitespace must not disqualify a description that is long enough.
  assert.equal(sitemapDescriptionIsSubstantial(`   ${"x".repeat(SITEMAP_MIN_DESCRIPTION_CHARS)}   `), true);
});
