import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("./route.ts", import.meta.url), "utf8");

test("a submission from our own address rings no inbox", () => {
  assert.match(source, /import \{[^}]*isInternalSubmitterEmail[^}]*\} from "@\/lib\/brevo"/s);
  assert.match(source, /const internalSubmitter = isInternalSubmitterEmail\(email\);/);
  // The owner notification sits in the else branch, so an internal submitter
  // never reaches it.
  assert.match(
    source,
    /if \(internalSubmitter\) \{[\s\S]*?\} else \{\s*await notifyBrevoOwnerSubmission\(/,
  );
  // The submitter confirmation carries the same guard.
  assert.match(source, /if \(email && !internalSubmitter\) \{\s*await syncBrevoRepositorySubmission\(/);
  // Neither relay may be reached without that guard.
  assert.doesNotMatch(source, /if \(email\) \{\s*await syncBrevoRepositorySubmission\(/);
  // A call at the function body's own indent would sit outside the guard.
  assert.doesNotMatch(source, /^  await notifyBrevoOwnerSubmission\(/m);
});

test("the skip is visible in the app logs", () => {
  assert.match(
    source,
    /console\.info\("Internal submitter: owner notification and submitter confirmation skipped"/,
  );
});
