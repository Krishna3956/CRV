import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { blockStepLimit, collectListItems, listEntry, normalizeMarkdown } from "./markdown-blocks.ts";

/* A CRLF README used to take the production instances down: the block scanner
   entered its list branch on "- item\r" (the branch tested `startsWith("- ")`)
   and then matched items with /^(\s*)[-*]\s(.+)$/, which cannot match a line
   ending in \r. The branch collected nothing, left the index where it was, and
   spun - pushing a block per iteration - until V8 aborted at the heap ceiling. */
const CRLF_README = ["# Title", "", "- Python 3.9+", "- pip", "", "## Next", "- one", "  - two"].join("\r\n");

test("normalizes CRLF and lone CR before any pattern sees the text", () => {
  assert.equal(normalizeMarkdown("a\r\nb\rc"), "a\nb\nc");
  assert.equal(normalizeMarkdown(CRLF_README).includes("\r"), false);
});

test("a CRLF list still opens a list block and its items are collected", () => {
  const lines = normalizeMarkdown(CRLF_README).split("\n");
  const index = lines.indexOf("- Python 3.9+");
  assert.ok(index > 0);
  assert.equal(listEntry(lines[index]), true);
  const { items, next } = collectListItems(lines, index);
  assert.deepEqual(items, [
    { text: "Python 3.9+", level: 0 },
    { text: "pip", level: 0 },
  ]);
  assert.equal(next, index + 2);
});

test("list entry and item matching can never disagree", () => {
  const adversarial = [
    "- ",          // opener with no text
    "* ",          // same with a star
    "- x\r",       // CRLF that survived a caller that did not normalize
    "  - y\r",
    "\t- z",
    "-",
    "-no-space",
    "",
  ];
  for (const line of adversarial) {
    const lines = [line, "- next"];
    const { items, next } = collectListItems(lines, 0);
    assert.ok(next > 0, `collectListItems stalled on ${JSON.stringify(line)}`);
    if (listEntry(line)) {
      // The scanner enters the branch, so the branch must both collect the
      // line it entered on and advance past it.
      assert.ok(items.length >= 1, `entry collected nothing on ${JSON.stringify(line)}`);
      assert.ok(next >= 1, `entry without advancement on ${JSON.stringify(line)}`);
    }
  }
});

test("the scan bound is generous enough for real documents", () => {
  assert.ok(blockStepLimit(0) >= 64);
  assert.ok(blockStepLimit(1000) > 1000);
});

/* The renderer is JSX and cannot be imported by node:test, so assert the
   wiring that makes the helpers above the ones it actually uses. */
test("the renderer normalizes, collects, and bounds its scan", () => {
  const source = readFileSync(new URL("../../components/repository/MarkdownRenderer.tsx", import.meta.url), "utf8");
  assert.match(source, /import \{[^}]*normalizeMarkdown[^}]*\} from "@\/lib\/repository\/markdown-blocks"/);
  assert.match(source, /const clean = normalizeMarkdown\(content\)/);
  assert.match(source, /if \(listEntry\(line\)\)/);
  assert.match(source, /const \{ items, next \} = collectListItems\(lines, i\);\s*\n\s*i = next;/);
  assert.match(source, /if \(\+\+steps > stepLimit\)/);
  // The old shape - a list branch that matched items itself and could stall -
  // must not come back.
  assert.equal(/lines\[i\]\.match\(\/\^\(\\s\*\)\[-\*\]\\s\(\.\+\)\$\//.test(source), false);
  assert.equal(/line\.startsWith\("- "\) \|\| line\.startsWith\("\* "\)/.test(source), false);
});
