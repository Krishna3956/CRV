import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cleanToolSlugParam } from "./tool-slug-param.ts";

/* 128 outreach emails went out with the tool URL inside brackets, and mail
   clients pull the closing bracket into the href. /tool/<slug>) 404s even
   though /tool/<slug> is fine. */

const SLUG = "hulryung--jlcpcb-skill-mcp";

test("strips the punctuation a sentence leaves on the end of a link", () => {
  assert.equal(cleanToolSlugParam(`${SLUG})`), SLUG);
  assert.equal(cleanToolSlugParam(`${SLUG}]`), SLUG);
  assert.equal(cleanToolSlugParam(`${SLUG}.`), SLUG);
  assert.equal(cleanToolSlugParam(`${SLUG},`), SLUG);
  assert.equal(cleanToolSlugParam(`${SLUG};`), SLUG);
  assert.equal(cleanToolSlugParam(`${SLUG}:`), SLUG);
});

test("strips escaped markup and a run of trailing punctuation", () => {
  assert.equal(cleanToolSlugParam(`${SLUG}&gt;`), SLUG);
  assert.equal(cleanToolSlugParam(`${SLUG}&amp;`), SLUG);
  assert.equal(cleanToolSlugParam(`${SLUG}).`), SLUG);
  assert.equal(cleanToolSlugParam(`${SLUG}.)`), SLUG);
  assert.equal(cleanToolSlugParam(`${SLUG}&gt;.`), SLUG);
});

test("never touches the inside of a slug, and leaves clean slugs alone", () => {
  assert.equal(cleanToolSlugParam(SLUG), SLUG);
  assert.equal(cleanToolSlugParam("owner--repo.name"), "owner--repo.name");
  assert.equal(cleanToolSlugParam("owner--re;po"), "owner--re;po");
  assert.equal(cleanToolSlugParam("owner--repo-mcp"), "owner--repo-mcp");
});

test("a slug is never reduced to nothing", () => {
  assert.equal(cleanToolSlugParam(")"), ")");
  assert.equal(cleanToolSlugParam("."), ".");
  assert.equal(cleanToolSlugParam("a)"), "a");
});

test("the tool route cleans the parameter before it looks anything up", () => {
  const page = readFileSync(new URL("../../app/tool/[name]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /const name = cleanToolSlugParam\(rawName\)/);
  // Serve, do not redirect: a redirect here produced a doubled Location.
  assert.equal(/if \(name !== rawName\) permanentRedirect/.test(page), false);
  // Both the page and its metadata have to see the cleaned value, or a link
  // with a bracket renders a page but ships a 404 title.
  assert.equal((page.match(/cleanToolSlugParam\(rawName\)/g) || []).length, 2);
});
