import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

// JSX drops a line break that sits between prose and a tag, so
//
//   TrackMCP accepts a narrow
//   <Inline>OTLP/HTTP JSON</Inline>
//
// renders as "a narrowOTLP/HTTP JSON". The docs pages shipped 34 of these
// before this guard existed. The fix is an explicit {" "}, and this scan fails
// the release gate when a new one appears.

const OPENING_TAG = /^<[A-Za-z>]/;
const PROSE_ENDING = /[A-Za-z0-9,;:]$/;
const CODE_LINE_START = /^(?:import|export|const|let|var|function|return|case|default|type|interface|\/\/|\*|\{|\}|\)|\.)/;

export function findMissingSpaceBeforeTag(source) {
  const violations = [];
  const lines = source.split("\n");
  let inTemplate = false;

  for (let index = 0; index < lines.length - 1; index += 1) {
    const current = lines[index];
    const next = lines[index + 1].trim();

    // Track multi-line template literals so documentation code samples, which
    // legitimately contain bare "<" characters, are never scanned as JSX.
    const backticks = (current.match(/`/g) || []).length;
    if (inTemplate) {
      if (backticks % 2 === 1) inTemplate = false;
      continue;
    }
    if (backticks % 2 === 1) {
      inTemplate = true;
      continue;
    }

    const trimmed = current.trimEnd();
    if (!trimmed || !next) continue;
    if (!OPENING_TAG.test(next)) continue;
    if (!PROSE_ENDING.test(trimmed)) continue;
    if (CODE_LINE_START.test(trimmed.trimStart())) continue;
    if (trimmed.trimStart().length < 3) continue;

    violations.push({ line: index + 1, text: trimmed.trim().slice(-80), next });
  }

  return violations;
}

function jsxSources(root) {
  const found = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      found.push(...jsxSources(full));
      continue;
    }
    if (entry.name.endsWith(".tsx")) found.push(full);
  }
  return found;
}

test("detects the real /docs/api regression", () => {
  const shipped = [
    "          If you already emit OpenTelemetry spans, TrackMCP accepts a narrow",
    "          <Inline>OTLP/HTTP JSON or protobuf</Inline> adapter at",
  ].join("\n");

  const violations = findMissingSpaceBeforeTag(shipped);
  assert.equal(violations.length, 1);
  assert.match(violations[0].text, /accepts a narrow$/);
});

test("detects a comma directly against the following inline element", () => {
  const shipped = [
    "          <Inline>context_parameter</Inline>,",
    "          <Inline>external_callback</Inline>, and more.",
  ].join("\n");

  assert.equal(findMissingSpaceBeforeTag(shipped).length, 1);
});

test("accepts the fixed form and ignores template literals and closing tags", () => {
  const fixed = [
    "          If you already emit OpenTelemetry spans, TrackMCP accepts a narrow{\" \"}",
    "          <Inline>OTLP/HTTP JSON or protobuf</Inline> adapter at{\" \"}",
    "          <Inline>/api/v1/otel/v1/traces</Inline>. Send the same key.",
    "          <Inline>value</Inline>",
    "          </Para>",
  ].join("\n");
  assert.deepEqual(findMissingSpaceBeforeTag(fixed), []);

  const sample = ["        <Code>{`curl \\", "        <not jsx>", "        `}</Code>"].join("\n");
  assert.deepEqual(findMissingSpaceBeforeTag(sample), []);
});

test("no page source puts prose directly against an inline element", () => {
  const root = path.join(process.cwd(), "src", "app");
  const offenders = [];
  for (const file of jsxSources(root)) {
    const source = fs.readFileSync(file, "utf8");
    for (const violation of findMissingSpaceBeforeTag(source)) {
      offenders.push(`${path.relative(process.cwd(), file)}:${violation.line} ...${violation.text}`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `Add {" "} between the prose and the element:\n${offenders.join("\n")}`,
  );
});
