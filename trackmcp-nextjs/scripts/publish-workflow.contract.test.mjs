import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const workflow = await readFile(new URL("../../.github/workflows/publish.yml", import.meta.url), "utf8");
const ciWorkflow = await readFile(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8");

test("web CI blocks high-severity production dependency advisories", () => {
  assert.match(ciWorkflow, /web-and-javascript:[\s\S]*?timeout-minutes:\s*30/);
  assert.match(ciWorkflow, /go:[\s\S]*?timeout-minutes:\s*10/);
  assert.match(ciWorkflow, /dotnet:[\s\S]*?timeout-minutes:\s*10/);
  assert.match(ciWorkflow, /npm audit --omit=dev --audit-level=high/);
  assert.match(ciWorkflow, /actions\/setup-python@v5/);
  assert.match(ciWorkflow, /python3 -m build/);
  assert.match(ciWorkflow, /python3 -m twine check dist\/\*/);
  assert.match(ciWorkflow, /Install TypeScript SDK dependencies for customer endpoint fixture/);
  assert.match(ciWorkflow, /timeout --signal=TERM --kill-after=30s 10m npm ci --prefix packages\/typescript-sdk/);
  assert.match(ciWorkflow, /go vet \.\/\.\.\.\n\s+- run: go run \.\/smoke/);
  assert.match(ciWorkflow, /Build reviewed NuGet artifact \(not published\)/);
  assert.match(ciWorkflow, /dotnet pack TrackMcp\.csproj --configuration Release --no-build/);
});

test("package checks are individually bounded so a leaked fixture cannot stall CI", () => {
  assert.match(ciWorkflow, /timeout --signal=TERM --kill-after=30s 10m sh -c 'python3 -m pip install build twine && python3 -m build && python3 -m twine check dist\/\*'/);
  assert.match(ciWorkflow, /timeout --signal=TERM --kill-after=30s 10m sh -c 'npm ci && npm run build'/);
  assert.match(ciWorkflow, /timeout --signal=TERM --kill-after=30s 5m npm audit --audit-level=high/);
  assert.match(ciWorkflow, /timeout --signal=TERM --kill-after=30s 10m npm test/);
  assert.match(ciWorkflow, /timeout --signal=TERM --kill-after=30s 10m npm run test:packed-consumer/);
  assert.match(ciWorkflow, /timeout --signal=TERM --kill-after=30s 10m sh -c 'npm ci && npm test'/);
  assert.match(ciWorkflow, /timeout --signal=TERM --kill-after=30s 10m python3 -m unittest discover -s tests -v/);
  assert.match(ciWorkflow, /timeout --signal=TERM --kill-after=30s 5m python3 smoke\.py/);
});

test("npm publication requires provenance and package preflight tests", () => {
  assert.doesNotMatch(workflow, /^\s*push:/m, "package publication must be deliberate, not push-triggered");
  assert.match(workflow, /id-token:\s*write/);
  assert.match(workflow, /attestations:\s*write/);
  assert.match(workflow, /actions\/attest-build-provenance@v2/);
  assert.match(workflow, /Attest TypeScript SDK artifact/);
  assert.match(workflow, /Attest TrackMCP CLI artifact/);
  assert.match(workflow, /npm pack --pack-destination "\$RUNNER_TEMP"/);
  assert.match(workflow, /Audit all release artifacts before publishing/);
  assert.match(workflow, /npm run test:package-release-audit/);
  assert.match(workflow, /npm test/);
  assert.match(workflow, /npm run test:packed-consumer/);
  assert.match(workflow, /npm audit --audit-level=high/);
  // A train that half-published can only be finished by resuming it, so an
  // existing version is no longer an unconditional failure. It is skipped only
  // when the published artifact matches what this run would publish; the hash
  // comparison is what keeps that honest, and a mismatch stays a hard stop.
  assert.match(workflow, /npm view "@trackmcp\/sdk@\$\{PACKAGE_VERSION\}" --json/);
  assert.match(workflow, /npm view "@trackmcp\/cli@\$\{PACKAGE_VERSION\}" --json/);
  assert.match(workflow, /openssl dgst -sha512/);
  assert.match(workflow, /dist\.integrity/);
  assert.match(workflow, /Skipping @trackmcp\/sdk@\$\{PACKAGE_VERSION\}: already published with identical integrity/);
  assert.match(workflow, /Skipping @trackmcp\/cli@\$\{PACKAGE_VERSION\}: already published with identical integrity/);
  assert.match(workflow, /Refusing to overwrite a different artifact/);
  assert.match(workflow, /npm publish --provenance --access public/);
  assert.match(workflow, /Verify TypeScript SDK registry publication/);
  assert.match(workflow, /sha512-\[A-Za-z0-9\+\/=/);
  assert.match(workflow, /registry\.npmjs\.org/);
  // The verification reads the registry document itself, because npm view can
  // serve a stale packument for minutes and false-negatived a real publish.
  assert.match(workflow, /Cache-Control: no-cache/);
  assert.match(workflow, /for attempt in \$\(seq 1 24\)/);
  assert.match(workflow, /Registry propagation pending/);
  assert.match(workflow, /confirm:[\s\S]*?RELEASE_TRAIN_APPROVED/);
  assert.match(workflow, /Require reviewed release-train confirmation/);
  assert.match(workflow, /inputs\.confirm.*RELEASE_TRAIN_APPROVED/);
  assert.match(workflow, /default: all/);
  assert.match(workflow, /options: \[all, typescript-python, typescript, python, cli\]/);
  assert.match(workflow, /inputs\.package == 'typescript-python'/);
  assert.match(workflow, /single_package_reason:/);
  assert.match(workflow, /Require an explicit exception for single-package publication/);
  assert.match(workflow, /inputs\.package != 'all'/);
  assert.match(workflow, /SINGLE_PACKAGE_REASON/);
  assert.match(workflow, /Single-package publication is an exception/);
  assert.match(workflow, /240 characters or fewer/);
  assert.match(workflow, /content intentionally omitted from logs/);
  assert.doesNotMatch(workflow, /Single-package exception recorded: \$\{SINGLE_PACKAGE_REASON\}/);
  assert.match(workflow, /inputs\.package == 'typescript'[\s\S]*inputs\.package == 'typescript-python'[\s\S]*inputs\.package == 'all'/);
  assert.match(workflow, /inputs\.package == 'cli' \|\| inputs\.package == 'all'/);
  assert.match(workflow, /inputs\.package == 'python'[\s\S]*inputs\.package == 'typescript-python'[\s\S]*inputs\.package == 'all'/);
  assert.match(workflow, /Preflight all release-train registry versions/);
  assert.match(workflow, /if: inputs\.package == 'all' \|\| inputs\.package == 'typescript-python'/);
  // The preflight reports what exists and leaves the decision to each publish
  // step, which compares artifacts before it either skips or refuses.
  assert.match(workflow, /the publish step will compare artifacts before deciding/);
  assert.doesNotMatch(workflow, /reconcile the release train before publishing/);
  const pythonBuildIndex = workflow.indexOf("Build Python release artifacts for the clean-runner audit");
  const auditIndex = workflow.indexOf("Audit all release artifacts before publishing");
  assert.ok(pythonBuildIndex >= 0, "the release train must build Python artifacts on a clean runner");
  assert.ok(pythonBuildIndex < auditIndex, "Python artifacts must exist before the release audit runs");
});

test("Python publication is deliberate and confirmation-gated", async () => {
  const pythonWorkflow = await readFile(new URL("../../.github/workflows/publish-python.yml", import.meta.url), "utf8");
  assert.match(pythonWorkflow, /workflow_dispatch:/);
  assert.match(pythonWorkflow, /description:.*RELEASE_TRAIN_APPROVED/);
  assert.match(pythonWorkflow, /if: inputs\.confirm == 'RELEASE_TRAIN_APPROVED'/);
  assert.doesNotMatch(pythonWorkflow, /^\s*push:/m);
  assert.match(pythonWorkflow, /Audit all release artifacts before publishing/);
  assert.match(pythonWorkflow, /npm run test:package-release-audit/);
  assert.match(pythonWorkflow, /attestations:\s*write/);
  assert.match(pythonWorkflow, /actions\/attest-build-provenance@v2/);
});

test("PyPI publication runs tests and validates built artifacts", () => {
  assert.match(workflow, /working-directory: packages\/python-sdk[\s\S]*?python -m unittest discover -s tests -v/);
  assert.match(workflow, /python -m unittest discover -s tests -v/);
  assert.match(workflow, /python -m build/);
  assert.match(workflow, /python -m twine check dist\/\*/);
  assert.match(workflow, /https:\/\/pypi\.org\/pypi\/trackmcp\/\$\{PACKAGE_VERSION\}\/json/);
  assert.match(workflow, /Attest Python SDK artifacts/);
  assert.match(workflow, /packages\/python-sdk\/dist\/\*/);
});

test("Python publication refuses an immutable duplicate version", async () => {
  const pythonWorkflow = await readFile(new URL("../../.github/workflows/publish-python.yml", import.meta.url), "utf8");
  assert.match(pythonWorkflow, /https:\/\/pypi\.org\/pypi\/trackmcp\/\$\{PACKAGE_VERSION\}\/json/);
  assert.match(pythonWorkflow, /already exists on PyPI; bump the package version before publishing/);
  assert.match(pythonWorkflow, /python -m twine check dist\/\*/);
  const pythonBuildIndex = pythonWorkflow.indexOf("Build Python release artifacts for the clean-runner audit");
  const auditIndex = pythonWorkflow.indexOf("Audit all release artifacts before publishing");
  assert.ok(pythonBuildIndex >= 0, "the standalone Python workflow must build artifacts on a clean runner");
  assert.ok(pythonBuildIndex < auditIndex, "Python artifacts must exist before the standalone audit runs");
});
