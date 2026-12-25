# Founder OS 100 Customer Readiness Ledger
## 2026-12-25 — SDK exit-flush and headless CLI release candidate

- [x] The release candidate `0.1.27` is prepared as `@trackmcp/sdk@0.1.27` and
  `@trackmcp/cli@0.1.15`, alongside the unchanged `trackmcp==0.1.20` on PyPI.
  It carries two fixes found by walking the public docs as a stranger: the
  TypeScript SDK now flushes queued events when a short-lived process ends
  (before this, an immediate-exit script delivered nothing while the same run
  with an eight-second wait delivered everything), and `init --no-browser`
  starts the device authorization on a headless box instead of refusing for
  want of a TTY.
- [x] Not yet published: registry evidence, provenance, and the published
  wording land with the publication workflow for this train.


## 2026-10-30 — formal customer endpoint UAT passed; recovery limitation recorded

- [x] Guarded GitHub Actions customer endpoint workflow `41049662323` ran from
  merged `main` commit `2365106b` with the reviewed endpoint, transport, and
  protocol inputs. The job passed and uploaded the redacted artifact
  `customer-endpoint-uat-41049662323`.
- [x] The formal workflow path now has the required encrypted telemetry secret
  and records the same bounded discovery evidence as the local runner: 30
  tools, 6 resources, 5 prompts, protected-resource metadata observed, and no
  delivery, hook, privacy, or queue errors.
- [x] The Supabase Free-plan backup/PITR limitation is explicitly accepted for
  a controlled first-100 pilot. Recovery remains logical-export-only with no
  guaranteed RPO/RTO; the release owner/project operator owns rollback and
  restoration. Evidence:
  `docs/evidence/supabase-backup-acceptance-2026-10-30.md`.
- [x] The release owner supplied the final approval verbatim: “FINAL GO — I
  approve TrackMCP for a controlled first-100-customer pilot as of
  2026-10-30, accepting metadata-only telemetry, manual/disabled-first
  alerting, Supabase Free-plan logical-export-only recovery with PITR disabled,
  the release owner as rollback/restoration owner, and the documented
  UAT/protocol limitations. This is a controlled pilot approval, not an
  unbounded production guarantee.” The formal register is **GO** for the
  bounded controlled first-100 pilot.

## 2026-10-30 — isolated AWS endpoint deployed and bounded UAT passed

- [x] The merged `main` workflow run `41048627524` updated the isolated
  App Runner service `trackmcp-customer-mcp-uat` in `ap-south-1` and waited
  for `RUNNING`. The provider permission previously blocking service creation
  is now applied and the durable operator-supplied AWS endpoint is reachable.
- [x] The same official-client UAT runner passed against that AWS endpoint:
  30 tools, 6 resources, 5 prompts, protected-resource metadata observed, and
  zero dropped events, hook errors, privacy errors, queued events, queued
  bytes, or delivery errors. Redacted report:
  `docs/evidence/customer-owned-endpoint-uat-aws-2026-10-30.json`.
- [x] The complete evidence record is retained in
  `docs/evidence/customer-owned-endpoint-uat-aws-2026-10-30.md`. It explicitly
  classifies the result as operator-supplied AWS UAT rather than independent
  third-party customer evidence.
- [x] The bounded pilot gate is closed by the formal customer endpoint UAT and
  accepted recovery limitation recorded above. This does not claim every
  third-party customer server, authenticated interoperability beyond the
  metadata pass, or provider backup/PITR evidence.

## 2026-10-30 — release-owner decisions recorded; durable AWS endpoint permission remains open

- [x] The release owner accepted synthetic evidence until real end-to-end
  customer-owned UAT, accepted the metadata-only telemetry boundary, accepted
  manual/disabled-first alerting for the pilot, accepted the current disabled
  PITR posture as a pilot limitation, accepted release-owner rollback and
  restoration ownership, and supplied `krishnaatmu@gmail.com` as the recovery
  contact.
- [x] The complete bounded MCP fixture surface remains implemented and was
  exercised through the product: 30 tools, 6 resources, 3 templates, 5
  prompts, and completion, while raw arguments, resource bodies, prompt values,
  credentials, and payloads remain redacted.
- [x] A temporary public HTTPS endpoint UAT passed catalog discovery with
  authorization supplied and zero queue, delivery, hook, or privacy errors.
  Evidence: `trackmcp-nextjs/docs/evidence/customer-owned-endpoint-uat-2026-10-30.json`.
- [x] The provider permission was granted, the isolated durable AWS endpoint
  was deployed successfully, and the same bounded UAT was rerun against it.
  Deployment history and the earlier permission failure remain preserved in
  `docs/evidence/customer-owned-endpoint-aws-deployment-2026-10-30.md`; the
  successful UAT is recorded above.

## 2026-10-30 — clean AWS health window proven; authenticated synthetic product UAT exercised

- [x] Fresh health run `41038856612` on merged `main` completed with evaluator
  state `healthy`. The AWS scheduler cadence gate is `proven` with 4 observed
  invocations, 0 errors, and 4 scheduled successes; the AWS end-to-end cadence
  gate is `proven` with 4 observed successes; and the worker-freshness gate is
  `proven` with 4 complete samples, zero parse failures, zero worker failures,
  zero retryable jobs, and current `worker_max_queue_lag_ms=832835`, within the
  `900000ms` budget. The redacted artifact is attached to the workflow run.
- [x] The synthetic customer MCP UAT passed against a deterministic local
  Streamable HTTP server with 30 tools, 6 resources, 3 resource templates, and
  5 prompts. It exercised 30 tool calls, 6 resource reads, 5 prompt retrievals,
  one completion request, and delivered 126 metadata-only telemetry events with
  no retained credentials, tool arguments, resource bodies, or prompt values.
  Evidence: `docs/evidence/synthetic-customer-mcp-uat-2026-10-30.json`.
- [x] The same deterministic synthetic MCP was then driven through the
  authenticated TrackMCP product ingest endpoint using a disposable test-workspace
  key. It exercised the same 30 tools, 6 resources, 3 templates, 5 prompts, and
  one completion; 126 metadata-only events reached the product, the client queue
  drained to zero with no delivery errors, and Setup refreshed to 5/5 required
  checks with first-event scope `synthetic-customer-mcp` / `uat` and 21-second
  observed lag. Evidence:
  `docs/evidence/authenticated-product-synthetic-mcp-uat-2026-10-30.json`.
- [x] These synthetic runs close the local and authenticated product-integration
  paths only; they remain test evidence and do not replace the durable
  operator-owned AWS endpoint UAT recorded above.
- [x] Release-owner GO/NO-GO, pilot scope, accepted limitations, backup/PITR
  posture, privacy acceptance, and rollback ownership are recorded above for
  the bounded first-100 pilot.

## 2026-10-30 — serial recovery sample is clean; AWS worker freshness still open

- [x] PR #770 merged to `main` as `96aeb50865e27fabe03f7511cfedc761aca3dbde`
  after the Go, .NET, and web/SDK CI lanes passed. The GitHub fallback recovery
  path now sends one serial `max_jobs:4` request so it cannot compete with the
  canonical AWS scheduler's four-way production fan-out.
- [x] Worker run `41023757195` completed one bounded batch with `processed=4`,
  `succeeded=4`, zero retryable/failed jobs, zero unparseable responses, and
  `max_queue_lag_ms=104488` (`within_budget`).
- [x] Health run `41026583693` authenticated to AWS and recorded five scheduler
  invocations, three end-to-end scheduled successes, and two scheduler
  failures/errors; the AWS end-to-end cadence sub-gate is proven.
- [x] The bounded GitHub recovery evaluation now has zero stale or incomplete
  samples after worker run `41026523923`, which observed no backlog.
- [ ] The overall health evaluator remains `warning`: AWS worker freshness is
  `1010614ms` against the `900000ms` budget and the current AWS window contains
  two scheduler failures/errors. Keep the provider-owned scheduler gate open
  until a clean bounded AWS window is retained; no readiness claim was
  loosened.

## 2026-10-30 — customer-owned endpoint UAT is operator-ready but unexecuted

- [x] The guarded `customer-endpoint-uat.yml` workflow remains manual-only,
  requires the exact confirmation phrase, accepts one explicit HTTPS endpoint,
  selects only the reviewed Streamable HTTP or SSE transport and allowlisted
  protocol versions, and grants only `contents: read`. It never enables the
  private-target fixture override in hosted execution.
- [x] The actual UAT runner and release-gate integration fixtures cover both
  official transports, bounded initialize/catalog discovery, same-origin
  redirect handling, protected-resource metadata observation without OAuth
  exchange, and mode-0600 reports that omit endpoint paths, credentials,
  session identifiers, and MCP payloads. The focused source, integration, and
  workflow contract suites pass.
- [ ] A real customer-owned endpoint run remains open. The repository Actions
  secret inventory checked on 2026-10-30 does not list
  `TRACKMCP_CUSTOMER_ENDPOINT_UAT_KEY` or
  `TRACKMCP_CUSTOMER_ENDPOINT_UAT_AUTH_TOKEN`; an operator must provision
  disposable credentials and execute the manual workflow before this gate can
  produce customer evidence. No customer endpoint was contacted by the local
  fixtures.

## 2026-10-30 — refresh-health evidence collection repaired and re-evaluated

- [x] Fixed the refresh-health workflow's CloudFormation output lookup to use
  the same backtick-literal query form as the successful scheduler deployment
  workflow. The previous query returned no Lambda ARN in health runs, causing
  AWS evidence to be replaced by an explicit unavailable marker.
- [x] PR #766 merged to `main` as `f9fbb0b7`. The focused workflow contract and
  refresh-health report tests passed, and all hosted web, Go, .NET, and Vercel
  checks passed.
- [x] Health run `41017434796` authenticated to AWS, collected the scheduler
  metrics, and proved four Lambda invocations, four scheduled successes, four
  complete worker samples, zero AWS errors, zero worker failures, and zero
  retryable jobs. The first fresh recovery run `41017484783` was complete but
  narrowly stale at `922692ms`; the follow-up `41017574546` processed four
  jobs with zero failures/retries/unparseable responses and `5271ms` lag.
- [ ] The freshness gate remains open. Health run `41017646038` still observed
  one AWS worker metric at `923273ms`, just above the `900000ms` budget, so the
  evaluator correctly reported `warning` with
  `freshness_budget_exceeded` and `aws_worker_freshness_not_proven`. Retain a
  fresh bounded AWS window with all worker samples within budget before closing
  this gate; no readiness claim was loosened.

## 2026-10-30 — OAuth provider discovery tolerates transient edge failures

- [x] Added a bounded provider-discovery helper for the sign-in and sign-up
  OAuth buttons. It retries only transient `408`, `425`, `429`, `500`, `502`,
  `503`, and `504` responses or network failures, with a maximum of three
  attempts and short delays; malformed or permanent responses fail closed.
- [x] The UI keeps a stable, non-clickable loading skeleton while discovery is
  pending, hides social actions when the provider endpoint cannot be trusted,
  and leaves email sign-in available. OAuth redirects and credentials are not
  retried or logged.
- [x] Added focused tests for transient recovery, bounded retries, permanent
  failures, malformed responses, and the component contract. `npm run
  test:auth-callback` passes 13/13 and `npm run test:translation` passes 18/18.
- [x] The authoritative `npm run test:release-gate` passes all suites after
  updating the translation contract to assert the helper boundary. Lint,
  TypeScript, and the production build remain green locally.
- [x] PR #765 is merged as main commit `177165180383e31bb7760040469f9aaa7f78f8a1`.
  App Runner deployment workflow `41013186081` passed the release gate, image
  rollout, production smoke, immutable identity, runtime-safety audit, and
  live translation-provider check. Direct origin postflight reports the same
  release SHA and `/api/auth/providers` returns both providers enabled.
- [ ] This does not replace authenticated Google/GitHub browser UAT,
  Supabase custom-domain configuration, or the still-open refresh-health
  freshness gate.

## 2026-10-30 — refresh backlog drained after catalog schema repair

- [x] PR #763 merged as main commit `12d0f6cd1367ebc5ba56abbcbafe7e812ecc14a3`.
  The accumulated production migration evidence, bounded App Runner warm-up,
  and readiness reconciliation are now on `main`; TrackMCP CI passed all web,
  Go, and .NET lanes before merge.
- [x] Worker run `41010829163` on the merged commit completed `4/4` jobs with
  zero failed, retryable, or unparseable responses and a `340108ms` maximum
  queue lag. The subsequent replay run `41010924200` completed `32/32` jobs
  with zero failures or retryable responses.
- [x] The seven remaining pre-migration `catalog_recompute` retries were
  replayed through the existing service-role enqueue RPC, not by editing job
  rows or deleting telemetry. Production queue postflight now reports
  `queued=0`, `running=0`, `retryable=0`, and `failed=0` (with `16883`
  succeeded jobs).
- [ ] The freshness gate remains open. Health run `41011008346` is correctly
  `warning`: it sees the historical pre-fix failures and only one scheduled
  sample in the bounded evaluation window. Three clean scheduled samples and
  healthy AWS worker metrics are still required; no gate was loosened.

## 2026-10-30 — production refresh worker catalog schema repair

- [x] Investigated the refresh-health warning from worker runs `41008199336`
  and `41008398867`. The bounded, redacted job diagnostics identified
  `catalog_recompute` retryable failures caused by the production table
  `trackmcp_catalog_versions` missing its source-declared `transport` column
  (`Postgres 42703`); this was a real schema/runtime drift, not a worker
  freshness false positive.
- [x] Applied the existing additive migration
  `supabase/migrations/20261030000001_catalog_transport_scope.sql` to the
  production Supabase project `TOP-MCP-v2` through the SQL Editor. The
  migration adds the caller-verified transport scope, labels legacy rows
  `unknown`, replaces the uniqueness scope, and creates the transport index;
  it does not delete or rewrite raw event content.
- [x] Read-only postflight query `6a2c21a2-a320-499e-a24c-75e847a6344c`
  returned `transport_column=true`, `transport_constraint=true`,
  `transport_index=true`, `snapshot_unique_constraint=true`,
  `total_rows=12`, `null_transport_rows=0`, and `unknown_transport_rows=12`.
- [x] Worker run `41008801744` processed six jobs with `succeeded=6`,
  `retryable=0`, `failed=0`, and no parse errors, confirming the catalog
  handler now executes against the repaired schema.
- [x] The 29 terminal windows created by the earlier schema drift were replayed
  through the existing service-role `trackmcp_enqueue_refresh_jobs` RPC (four
  idempotent jobs per bounded 15-minute window; no direct row edits or event
  deletion). The replay returned HTTP 200 for all 29 windows. Worker run
  `41009752692` completed 40/40 jobs successfully; the next run completed
  another 10 before its bounded client deadline, with no handler failures.
- [x] The refresh workflow now gives App Runner cold starts a bounded 70-second
  read-only warm-up (`10` retries, `55s` retry budget) and has a contract test
  for those limits. This prevents a transient provider 502 from being
  misclassified as a durable worker defect; the older pre-change runs remain
  retained as evidence.
- [ ] Freshness is not yet a GO: seven pre-migration catalog retries and two
  lease-recovery jobs remain in bounded backoff after transient 502 responses.
  The worker must drain them and a subsequent health report must prove three
  healthy samples before the freshness gate can be marked complete. No gate
  was loosened or suppressed.

## 2026-10-30 — CLI entrypoint fix and deployment retry verified

- [x] Reproduced the published `@trackmcp/cli@0.1.12` defect from a clean npm
  environment. The npm/npx `.bin` symlink failed the module entrypoint guard,
  so `init`, `doctor`, and `--help` all exited 0 with no output before argument
  parsing, browser authorization, or error handling ran.
- [x] Confirmed the published `@trackmcp/cli@0.1.14` fix: both documented npm
  invocation forms print help; `doctor --non-interactive` prints diagnostics;
  and missing-key init exits 1 with an actionable message. The packed-consumer
  suite passes 26/26, including the npm-bin symlink path under Node 25.6.0.
- [x] PR #761 merged as main commit
  `4dc0d99196b16a09280f753a855c055d74ff8f01`. Immutable App Runner workflow
  `41006257339` passed release gate, image push, rollout, 36-check production
  smoke, immutable identity, runtime-safety checks, and live translation audit.
- [x] The earlier redeploy `41005436310` is retained as evidence of a transient
  cold-origin smoke timeout. A direct rerun against the deployed origin passed
  all 36 read-only checks before the warm immutable rerun was marked green.

## 2026-10-30 — deployment audit exposed transient App Runner 502 and is hardened

- [x] PR #760 merged as main commit
  `bdc0a682a413d84de849f84161fa332bb5148b2a`. Main CI, the App Runner image
  build, rollout wait, read-only production smoke, immutable release identity,
  and runtime-safety checks all passed.
- [x] The deployment workflow failed only at the all-sitemap translation audit:
  one request to `/blog/mcp-server-incident-response` received a transient
  App Runner HTTP 502 while the other route checks and the provider probe
  passed. A subsequent direct-origin probe returned HTTP 200 for the root,
  health endpoint, and that article, with the language switcher and Chinese
  provider response present.
- [x] Follow-up source hardening retries only bounded transient GET page probes
  (`429`, `502`, `503`, `504`) and explicitly opts the stateless fixed
  translation probe into the same retry budget; ordinary POST requests remain
  non-retryable. The deployment contract test covers this boundary.
- [x] The focused deployment-contract test, full 154-suite release gate, and
  211-route production build pass on the follow-up branch.
- [x] Follow-up PR #761 and the warm immutable App Runner redeployment passed
  the complete translation audit. The first workflow failure is retained as
  evidence; the second run is the authoritative green deployment.

## 2026-10-30 — production account-identity namespace migration applied

- [x] Applied the reviewed additive migration
  `20261029000002_account_identity_version.sql` to the production Supabase
  project `TOP-MCP-v2` through the SQL Editor. The column was added to
  `public.trackmcp_events`; the current `sha256-v1` backfill was a no-op because
  the production event set currently has zero non-null `account_key` rows.
- [x] Added and verified the `trackmcp_events_account_identity_version_check`
  constraint, the
  `trackmcp_events_workspace_account_identity_started_idx` index, and the
  schema comment. The bounded postflight returned
  `version_column=true`, `version_constraint=true`, `version_index=true`,
  `total_events=117233`, `keyed_events=0`, `versioned_events=0`,
  `invalid_versioned_events=0`, and `orphan_versions=0`.
- [x] Recorded the verified execution in
  `public.trackmcp_migration_execution` with source SHA
  `9c46a1a5e0232c43c72b70464977ec69f3669515` and postflight reference
  `supabase-sql-postflight-2026-10-30-account-identity`; a readback returned
  the exact row.
- [ ] This closes the production schema prerequisite only. The current source
  review branch still needs merge/deployment, and privacy acceptance,
  customer-owned protocol UAT, backup/PITR, and release-owner approval remain
  independent gates.

## 2026-10-30 — privacy export preserves catalog transport scope

- [x] Account privacy exports now select and project the caller-verified
  `transport` label for catalog entity reads, keeping the exported evidence
  shape aligned with the transport-scoped production schema.
- [x] The projection uses an explicit allowlist (`stdio`, `streamable_http`,
  `sse`, `custom`, `unknown`) and maps unsupported or legacy values to
  `unknown`; no raw URIs, names, arguments, payloads, or content are added.
- [x] Focused privacy-export tests, the route contract test, TypeScript, and
  ESLint pass. The full release gate passes 154 suites and the production
  build passes with 211 routes.
- [ ] This source fix is on the current review branch and has not changed the
  deployed `main` runtime until the branch is merged and deployment evidence
  is available. Privacy acceptance, authenticated customer UAT, and release
  owner approval remain open gates.

## 2026-10-30 — production transport-scope migrations applied

- [x] Applied `20261030000002_task_transition_scope.sql` to the production
  Supabase project `TOP-MCP-v2` through the SQL Editor. The migration completed
  with “Success. No rows returned”; it is additive and leaves legacy rows
  nullable/unknown.
- [x] Applied `20261030000003_catalog_entity_transport_scope.sql` to the same
  production project. The migration completed with “Success. No rows
  returned”; it adds only the nullable caller-verified transport column,
  constraint, index, and comment.
- [x] Ran a read-only `information_schema.columns` postflight. It returned all
  five expected columns: `service`, `environment`, `server_id`, and
  `transport` on `trackmcp_task_transitions`, plus `transport` on
  `trackmcp_catalog_entity_reads`.
- [x] Ran a second read-only catalog query against `pg_constraint` and
  `pg_indexes`; both transport checks and both transport-scope indexes returned
  `true`.
- [x] Recorded the two verified executions in
  `public.trackmcp_migration_execution` with bounded operator identity,
  source SHAs (`0c32f98e` and `6084762e`), and the same postflight reference;
  a read-only lookup returned both rows.
- [x] Existing rows were not backfilled or rewritten. Raw task handles,
  endpoint URLs, resource URIs, prompt names, arguments, and contents remain
  outside the schema change.
- [ ] Customer-owned multi-transport UAT, production application deployment
  of the source projection changes, and release-owner approval remain open.

## 2026-10-30 — v2 protocol activity preserves capability-aware transport and MRTR evidence

- [x] The v2 protocol-activity projection now preserves bounded per-transport
  outcomes, capability-aware matched-pair counts, MRTR linkage counts, and
  capability-gap explanations already computed by the v1 analytics engine.
- [x] Transport and protocol-family labels are allowlisted; counts are capped;
  malformed values fail closed; and raw payloads, handles, and arguments are
  never projected.
- [x] Integration and contract coverage verifies transport bounds, unknown
  fallback, capability-gap filtering, MRTR provenance, and privacy behavior.
- [x] The projection preserves the bounded MRTR limitation text and bounds the
  requested analytics window, so v2 consumers receive the same explanation
  and uncertainty boundary as the v1 analytics engine.
- [x] v2 also preserves bounded sampling/elicitation decision counts and
  completion-friction metadata, including their limitations, instead of
  silently dropping those modern-protocol evidence fields.
- [ ] This is a source-level read-model correction. Production migration
  application, authenticated customer-owned protocol UAT, and release-owner
  approval remain open gates.

## 2026-10-30 — catalog history transport labels fail closed

- [x] The v2 catalog-history projection now allowlists transport labels and
  maps malformed or unsupported values to `unknown` for both current and
  predecessor snapshots.
- [x] Added integration coverage proving supported labels remain visible while
  unsupported labels cannot become an unreviewed product claim.
- [ ] Legacy snapshot rows and cross-transport lineage still require the
  additive production migration and authenticated customer-owned UAT.

## 2026-10-30 — v2 resource/prompt projections preserve transport coverage

- [x] The v2 Resources and Prompts read-model projection now carries a bounded
  transport breakdown instead of silently dropping the field from the v1
  analytics response.
- [x] Transport labels are allowlisted (`stdio`, `streamable_http`, `sse`,
  `custom`, `unknown`), counts are clamped, and malformed labels fail closed to
  `unknown`; no names, URIs, contents, or arguments are introduced.
- [x] Route integration and contract tests cover preservation, bounds, and
  privacy behavior for both resources and prompts.
- [ ] Production legacy rows remain `unknown` until the additive migration is
  applied; authenticated customer-owned multi-transport UAT remains open.

## 2026-10-30 — transport coverage is visible in Resources & prompts

- [x] The Resources & prompts dashboard now renders the bounded durable
  `transport_breakdown` for resources and prompts, including reads, successful
  reads, and failed reads for each caller-verified transport.
- [x] The example model and live API therefore share the same evidence shape;
  the UI no longer hides a transport dimension that analytics already exposes.
- [x] Dashboard contract coverage verifies the field and label are consumed,
  and the full focused dashboard/typecheck/lint checks pass.
- [ ] Legacy production entity-read rows remain `unknown` until the additive
  migration is applied; customer-owned multi-transport UAT remains open.

## 2026-10-30 — resource/prompt interaction handles are server-scoped

- [x] Analytics now namespaces opaque `interaction_id` and `request_state_hash`
  handles by bounded service, environment, server, and transport provenance
  before collapsing observations into one resource read or prompt call.
- [x] Identical handles emitted by separate MCP servers remain separate
  interactions, so retries, stalls, and completions cannot be fabricated across
  deployments. Missing provenance is retained as an explicit `unknown` scope.
- [x] Added a regression fixture for the cross-server collision and updated the
  history projection so previous-period comparisons use the same scope rule.
- [ ] Customer-owned multi-server UAT and production migration/application
  gates remain open; this change is source-level analytics correctness.

## 2026-10-30 — durable resource/prompt reads preserve transport scope

- [x] Hash-only `resources/read` and `prompts/get` projections now retain the
  caller-verified transport label (`stdio`, `streamable_http`, `sse`, `custom`,
  or `unknown`) without storing URIs, names, arguments, or contents.
- [x] The analytics entity-read evidence now exposes bounded per-transport
  counts, keeping cross-transport reads distinguishable instead of implying a
  single homogeneous source.
- [x] Added the additive migration, complete-postflight coverage, worker
  selection coverage, and privacy-safe projection tests.
- [ ] Existing production rows remain legacy `unknown` until the migration is
  applied; authenticated multi-transport customer UAT remains open.

## 2026-10-30 — durable task evidence no longer double-counts event-window facts

- [x] Durable task transition reads now include their bounded source event ID.
  When the same source event is already present in the selected event window,
  the lifecycle aggregator keeps one observation instead of counting the
  durable projection a second time.
- [x] Late durable transitions without a matching source event remain included,
  preserving the purpose of the transition history for delayed completion or
  expiry evidence. Deduplication stays scoped by task hash and issuer scope.
- [x] Added a regression fixture covering the duplicate durable/event-window
  path; the raw task handle and payload privacy boundary is unchanged.
- [ ] This is a read-model correctness fix. Production migration application,
  customer-owned transport UAT, and release-owner gates remain open.

## 2026-10-30 — task lifecycle joins now carry issuer scope

- [x] Durable task transition rows now retain only bounded issuer provenance:
  service, environment, optional server ID, and a caller-verified transport
  label. Raw task handles, URLs, and payloads remain excluded.
- [x] Task aggregation keys by task hash **and** that scope, so an identical
  task ID issued by two MCP servers cannot be merged into one lifecycle or
  manufacture a completed/failed state across tenants or deployments.
- [x] Existing rows remain readable as `unknown` legacy scope; the additive
  migration does not backfill or rewrite historical evidence. API responses
  expose the bounded scope so operators can distinguish separate issuers.
- [ ] The migration must be applied to the deployed Supabase project before
  the new durable columns are written. Authenticated customer-owned transport
  UAT and the external release-owner gates remain open.

## 2026-10-30 — cross-language modern task notifications reconciled

- [x] Python, Go, and .NET now expose explicit caller-owned helpers for the
  official `notifications/tasks` envelope. They hash task handles locally,
  allowlist task status, and count keyed or legacy list-shaped inputs without
  retaining task IDs, values, result content, or status messages.
- [x] Go and .NET retain caller-verified transport and direction; Python keeps
  the same bounded transport/direction contract. Invalid provenance and
  unknown status values fail closed, and all counts remain capped at 100.
- [x] Python coverage passes **43/43** locally, including modern object-shaped
  input counts, direct task-notification privacy coverage, and wrapper-path
  coverage. Hosted CI run `40997420067` passed the Go, .NET, and web/JavaScript
  lanes for the cross-language source change; the local workspace does not
  install the Go or .NET toolchains.
- [ ] This closes source-level cross-language projection parity only. The
  published TypeScript/Python artifacts and reviewed Go/.NET source packages
  require the next coordinated release workflow; authenticated customer-owned
  Tasks UAT and full transport lifecycle ownership remain separate gates.

## 2026-10-30 — modern task-notification telemetry reconciled

- [x] The TypeScript Node transport observer now projects the official
  `notifications/tasks` lifecycle envelope into the canonical event fields:
  one-way task-handle hash, explicit task status, and bounded input
  request/response counts. Task IDs, result content, input values, and status
  messages remain excluded from telemetry.
- [x] Object-shaped `inputRequests`/`inputResponses` used by the modern Tasks
  extension are counted by key only; legacy array-shaped MRTR fixtures remain
  supported and all counts are capped at 100.
- [x] SDK regression coverage passes **109/109**, including a notification
  lifecycle privacy fixture and object-shaped input-count fixture. The README
  and protocol matrix now describe the observer boundary accurately.
- [ ] This is a source-level SDK capability correction. The published
  `@trackmcp/sdk@0.1.26` artifact is unchanged; package publication for the
  next coordinated version and authenticated customer-owned Tasks UAT remain
  separate release gates.

## 2026-10-30 — cross-language publication boundary verified

- [x] Hosted CI runs `go test ./...`, `go vet ./...`, and the Go runtime smoke
  harness; the .NET lane runs Release build, produces a reviewed NuGet package
  into the runner workspace, and runs the hosted smoke project.
- [x] The publication workflow has no Go or NuGet upload step. Public docs and
  package READMEs consistently describe Go and .NET as reviewed source
  packages, so the product does not imply registry availability that has not
  been verified.
- [x] `test:nonpublished-sdk-docs`, `test:package-provenance`,
  `test:dependency-pins`, `test:publish-workflow`, `test:docs-version`, and
  `test:package-release-audit` pass locally; the release artifact audit still
  covers only the approved npm/PyPI train.
- [x] The consolidated tree also passed the complete **154-suite** release
  gate, ESLint, and the production build with **211 routes** generated.
- [ ] Go/.NET registry publication remains an explicit release-owner decision;
  no package will be published or advertised without that decision and a
  corresponding clean-consumer/provenance gate.

## 2026-10-30 — transitive MCP dependency advisory closed

- [x] npm audit identified `@hono/node-server@2.1.1` through
  `@modelcontextprotocol/sdk@1.32.2`, affected by GHSA-rmxm-3fg6-px4f
  (double-decoding of static request paths in `serveStatic`).
- [x] Both the web workspace and TypeScript SDK workspace now pin the patched
  `@hono/node-server@2.1.5` through explicit overrides and synchronized lockfiles.
  The runtime dependency tree resolves the override rather than the vulnerable
  transitive version.
- [x] The dependency-pin contract asserts the override and lockfile versions;
  both workspace audits report zero vulnerabilities, the TypeScript SDK suite
  passes 107/107, lint/build pass, and the complete **154-suite** release gate
  passes.
- [ ] This closes the identified dependency advisory only; it does not change
  the separately documented external protocol, privacy, backup, UAT, or
  release-owner gates.

## 2026-10-30 — cross-language dependency surface rechecked

- [x] The Python SDK has no declared runtime dependencies in `pyproject.toml`;
  its correctly scoped local unittest run passes **40/40**. The CLI workspace
  npm audit also reports zero vulnerabilities.
- [x] The Go SDK is standard-library-only (`go.mod` has no requirements), and
  the .NET SDK project has no PackageReference entries. Their source packages
  therefore have no third-party package lock to audit in this checkout.
- [x] The initial Python command run from the repository root was discarded
  because it imported the globally installed package rather than local source;
  the package-directory `PYTHONPATH=.` run is the authoritative result.
- [ ] Go/.NET compiler and registry verification remain separate environment or
  publication gates; absence of third-party dependencies is not a publication
  claim.

## 2026-10-30 — rendered SEO and live blog verification refreshed

- [x] The built standalone app passed `npm run seo:audit`: **157 URLs** were
  checked and every audited route returned HTTP 200 with a title, description,
  canonical URL, and exactly one H1.
- [x] The live expanded blog batch passed the local live-blog audit: all **30**
  article URLs returned HTTP 200, with complete metadata/source-link checks and
  article lengths between 1,194 and 1,549 words.
- [x] Public probes for `/`, `/blog`, `/docs`, `/dashboard`, `/sitemap.xml`,
  and `/robots.txt` returned HTTP 200. The live robots policy declares both
  sitemaps, allows the requested search/AI crawlers, and keeps `/admin` and
  `/api/` disallowed for the wildcard crawler.
- [ ] Google Search Console indexing/canonical reports and external backlink
  counts still require credentialed external-tool evidence; sitemap inclusion
  and successful HTTP responses are not treated as indexing or backlink proof.

## 2026-10-30 — incident volume disclosure copy reconciled

- [x] Issues incident disclosures no longer append a second “affected” label
  after a summary that already distinguishes observed affected volume from
  eligible comparison volume. Latency, catalog, and workflow signals remain
  explicitly unavailable for an affected-event count.
- [x] The dashboard feature-coverage table now matches the shipped API and UI:
  supported rate metrics expose the comparison numerator/denominator, while
  notification attempts remain bounded and lazy-loaded in incident evidence.
- [x] Dashboard contract coverage, ESLint, TypeScript, and the complete
  **154-suite** release gate pass on the exact tree before this ledger update.
- [ ] This is a truth/UX reconciliation only; it does not enable disabled-first
  alert scheduling or close external endpoint, privacy, backup, or release-owner
  gates.

## 2026-10-30 — P1-05 incident volume is explicit and metric-scoped

- [x] The authenticated alert-incidents serializer now exposes bounded
  `affected_volume`, `eligible_volume`, and `volume_basis` fields. For error,
  empty-result, retry, authorization, and deployment rate findings, affected
  volume is the observed comparison numerator and eligible volume is the
  comparison denominator.
- [x] Latency, catalog-drift, and workflow-completion findings do not receive
  a fabricated affected count. They return `affected_volume: null` with
  `volume_basis: "not_defined"` when the metric has no safe per-event
  interpretation. Existing explicit evidence is accepted only for supported
  rate metrics and remains bounded.
- [x] Dashboard Issues uses the new fields while retaining the truthful
  eligible-volume fallback for legacy fixtures. Serializer, route integration,
  tenant-boundary, dashboard contract, typecheck, and lint coverage pass.
- [ ] This improves incident explainability but does not enable alert delivery,
  change disabled-first scheduling, or close external customer-endpoint,
  privacy, backup, or release-owner gates.

## 2026-10-30 — exact npx CLI invocation is now a regression contract

- [x] The packed CLI consumer test now runs the exact documented
  `npx --no-install @trackmcp/cli --help` path in addition to the raw npm bin
  symlink and `npm exec --package` paths. This protects npm argument forwarding
  and symlink resolution together, which was the published 0.1.12 failure
  boundary.
- [x] The corrected `@trackmcp/cli@0.1.14` registry package still prints help,
  emits diagnostics for `doctor`, and returns an actionable non-interactive
  `init` error. Browser authorization remains reached only from an interactive
  terminal and never runs from package installation hooks.
- [x] The exact current tree passed the complete **154-suite** release gate,
  including the package-consumer gate and all CLI, auth, privacy, protocol,
  dashboard, OTLP, translation, and tenant-isolation checks.
- [ ] This closes the CLI entrypoint regression evidence. It does not close the
  separate external pilot gates for customer-owned endpoint UAT, privacy and
  backup acceptance, registry publication promises, or release-owner GO/NO-GO.

## 2026-10-30 — Setup first-event verification is manually refreshable

- [x] Setup now exposes a visible **Refresh setup check** action beside the
  connection status. It re-runs the authenticated, workspace-scoped v2 setup
  evidence query and refreshes the analytics window without claiming health or
  reachability.
- [x] The control has an explicit loading state, disabled duplicate requests,
  keyboard focus styling, and the existing retry path uses the same bounded
  action. No key material or event payload is sent by the browser.
- [x] Dashboard contract coverage verifies the refresh token, loading state,
  action label, and retry wiring; the full release gate remains the required
  follow-up.
- [ ] This makes evidence refresh actionable but does not prove SDK
  installation, server reachability, durable delivery, customer-owned endpoint
  interoperability, or the other external pilot gates.

## 2026-10-30 — CLI npm-bin silent-exit root cause verified and fixed

- [x] Reproduced the reported behavior from a clean npm cache against the
  published `@trackmcp/cli@0.1.12`: help returned exit 0 with zero stdout,
  proving the failure was inside the package entrypoint rather than browser
  authentication or the local workspace.
- [x] Identified the cause: the 0.1.12 guard compared a symlinked
  `node_modules/.bin/trackmcp` path with `resolve()`, so the guard skipped
  `main()` and silently exited before parsing any command.
- [x] Verified the `realpathSync()` entrypoint fix in the published
  `@trackmcp/cli@0.1.14`; clean-cache help, doctor, and non-interactive init
  now emit deterministic output and status codes.
- [x] CLI package tests pass all 26 tests, including the packed npm-bin
  symlink, npm exec, init, doctor, browser failure, and authorization failure
  paths. Package-lock metadata is synchronized to 0.1.13.
- [ ] This fixes the CLI release train; it does not close the separate
  customer-owned endpoint/UAT, provider, backup/PITR, privacy, or release-owner
  GO/NO-GO gates.

## 2026-10-30 — bounded telemetry recency closes the dashboard freshness gap

- [x] `data_trust` now carries `observation_recency` with four explicit states:
  `recent`, `stale`, `no_observation`, and `unknown`. The classification uses a
  fixed 24-hour evidence threshold and never represents service health,
  connectivity, or delivery success.
- [x] All public v2 data-trust projections sanitize the new field, preserving
  the existing workspace-scoped and metadata-only boundary. Malformed or legacy
  responses degrade to a bounded derived state rather than being trusted.
- [x] The dashboard Data trust panel now shows **Telemetry recency** alongside
  the observed watermark and explains the evidence-only limitation.
- [x] Focused data-trust, v2 projection, and dashboard contract tests passed.
- [ ] This improves recency visibility only; customer-owned transport UAT,
  provider/backup/privacy acceptance, and release-owner GO/NO-GO remain open.

## 2026-10-30 — package and release truth rechecked

- [x] Public registry verification was repeated for the current release train:
  npm serves `@trackmcp/sdk@0.1.26` and `@trackmcp/cli@0.1.14`; PyPI serves
  `trackmcp==0.1.20` with wheel SHA-256
  `738e6ca64fb5ea91b80bfe1fc9a88457783cc7e5fc264b5f8e122347922aae07`.
- [x] The current source tree passed the clean build and lint checks, and the
  full release gate passed 154 suites.
- [x] `docs/FOUNDER-OS-PDF-TRUTH-AUDIT.md` now distinguishes registry-verified
  package artifacts and candidate-verified engineering from the still-open
  external pilot gates.
- [ ] This does not close customer-owned endpoint/protocol UAT,
  privacy/deletion acceptance, backup/PITR, sustained reliability evidence,
  release-owner GO/NO-GO, or other provider/owner gates listed below.

## 2026-10-30 — protocol decision analytics reconciled with implementation

- [x] The deployed analytics projection already exposes bounded
  `protocol_decisions` for sampling and elicitation (`accept`, `decline`, and
  `cancel`) and keeps the values, prompts, schemas, and response content out of
  the response.
- [x] Capability-scoped request/response matching is implemented for the
  protocol-family projection, with negotiated, no-advertisement, and unknown
  evidence kept distinct. The current integration coverage includes sampling
  and elicitation matches, cross-server handle isolation, and durable-fact
  fallback behavior.
- [x] The PDF truth audit was corrected so these are no longer described as
  missing engineering vectors. Remaining limitations are explicit: only
  allowlisted decisions count, accept is not business approval, and
  authenticated customer-owned transport/UAT remains external.
- [x] The complete release gate remains green at 154 suites; this is a truth
  reconciliation of the deployed capability, not a new runtime claim.

## 2026-10-30 — release-gate and package-boundary recheck

- [x] The complete local release gate passed **154 suites** after the CLI and
  readiness reconciliations; standalone ESLint and the production Next.js build
  also passed, generating **211 routes**.
- [x] The published-artifact audit passed for `@trackmcp/sdk@0.1.26`,
  `@trackmcp/cli@0.1.14`, and `trackmcp==0.1.20`, scanning 18 packed artifact
  files for credential-shaped values. The non-published SDK contract suite
  passed **16/16** and continues to state that Go and .NET are reviewed source
  packages, not registry releases.
- [x] No application deployment was required for this docs/package evidence
  recheck. The deployed application remains the immutable runtime recorded in
  the current release checkpoint above.
- [ ] Go/.NET registry publication, customer-owned endpoint interoperability,
  backup/PITR, privacy acceptance, and release-owner GO/NO-GO remain explicit
  external or owner gates; these green checks do not close them.

## 2026-10-30 — capability-aware protocol analytics deployed

- [x] Protocol-family request/response joins now precompute bounded capability
  advertisements by server scope before matching opaque handles.
- [x] The dashboard distinguishes negotiated pairs from pairs observed without
  an advertisement and pairs where capability evidence is unavailable; this
  avoids presenting a request/result match as proof of negotiated support.
- [x] Analytics integration and dashboard contract tests pass, with no raw
  request IDs, interaction handles, capability payloads, or user content in
  the projection.
- [x] PR #757 merged as `c6b6e85a43c33629e73694eb312e4e7db24b5a35`;
  main CI `40988182750` and App Runner deployment `40988182608` passed the
  full release gate, rollout, production smoke, runtime-safety, translation,
  and immutable identity checks. The direct-origin health probe reports the
  same SHA.
- [ ] Authenticated customer-owned protocol UAT is still required before this
  becomes customer-interoperability evidence; no unsupported protocol or
  negotiated-support claim is made from the deployed fixture alone.

## 2026-10-30 — production key lifecycle evidence reconciled

- [x] The disposable production UAT recorded on 2026-10-28 verified workspace
  and key creation (`201`), workspace listing (`200`), active-key rotation
  (`201`), rejection of the old key after rotation (`401`), acceptance of the
  replacement (`200`), replacement-key revocation (`200`), and rejection of
  the replacement after revocation (`401`). Both disposable credentials ended
  revoked, and the report retained statuses only.
- [x] The account key and key-status routes have not changed since that UAT;
  the only later workspace-route change was OAuth provisioning idempotency.
  The evidence therefore remains applicable to the current deployed route
  implementation, while the source/runtime release gates remain separate.
- [x] The active register below now distinguishes the verified key mutation
  boundary from the still-open customer-owned endpoint and protocol UAT.
- [ ] This does not close transport-owned reconnect/replay, durable
  subscriptions, OAuth token exchange, privacy acceptance, backup/PITR, or
  release-owner approval.

## 2026-10-30 — translation observer stability fix deployed

- [x] PR #754 merged to `main` as
  `3a1a70c8e4f2197343f487f3d443d68e334a8027`.
- [x] Main CI passed web, Go, and .NET; App Runner workflow `40985423350`
  completed the release gate, image rollout, immutable identity check,
  production smoke, runtime-safety audit, and live Chinese translation check.
- [x] Direct App Runner `/api/health` reports the merged SHA. Representative
  public probes for health, OAuth provider discovery, homepage, sign-in,
  dashboard, sitemap, and robots returned 200.
- [ ] The fix prevents the translation runtime from reprocessing its own DOM
  writes; provider-account UAT, retention/recovery posture, customer-owned
  transport UAT, and release-owner GO/NO-GO remain open gates.

## 2026-10-30 — first-login session race fix deployed

- [x] PR #751 merged to `main` as
  `d82cbf6f0318957cc212c4d6aa94d3ef2784454b`.
- [x] Main CI workflow `40982469835` passed the web, Go, and .NET lanes.
- [x] App Runner deployment workflow `40982469955` completed successfully,
  including the immutable runtime identity and read-only production smoke.
- [x] Both `https://app.trackmcp.com` and the direct App Runner origin report
  the merged SHA from `/api/health`; public `/`, `/signin`, `/dashboard`,
  `/sitemap.xml`, `/robots.txt`, and `/api/auth/providers` returned 200, with
  Google and GitHub discovery enabled.
- [ ] Provider-account browser UAT and release-owner acceptance remain open;
  this release closes the dashboard's client-side session settlement race but
  does not claim every external OAuth configuration gate is complete.

## 2026-10-30 — first-login OAuth session settlement hardened

- [x] The dashboard now listens for Supabase's authoritative
  `onAuthStateChange` session event while retaining a bounded `getUser()`
  fallback. A callback session that arrives just after the first render is
  hydrated instead of falling through to the sign-in empty state and asking a
  new user to authenticate a second time.
- [x] Hydration is single-settlement and cancellation-safe: duplicate
  `INITIAL_SESSION`/poll results cannot load the workspace twice, and the
  auth subscription is removed when the dashboard unmounts.
- [x] Dashboard page contracts, TypeScript, and ESLint pass for the change.
- [ ] This closes the client-side session race only. Provider configuration,
  first-time Google/GitHub browser UAT, workspace provisioning, and the
  release-owner pilot gates remain separately evidenced.

## 2026-10-30 — transport-scoped catalog lineage

- [x] Catalog snapshot writes now preserve a bounded caller-verified transport
  label (`stdio`, `streamable_http`, `sse`, `custom`, or `unknown`) and use it
  in snapshot deduplication and predecessor joins.
- [x] Analytics v1 and v2 return the label with the existing hash/count-only
  lineage projection; no raw endpoint, session, catalog identity, or payload
  crosses the browser boundary.
- [x] The additive migration, read-only postflight, refresh-worker tests,
  catalog-route tests, and tenant-isolation checks pass locally.
- [x] Release `1afc766ebcf3db9b9149e02104eab74dd377cd42` passed post-merge CI
  (`40978136898`) and the App Runner deployment workflow (`40978136879`,
  attempt 2). Public `/api/health`, `/`, `/sitemap.xml`, and the representative
  tool route returned 200; the authenticated catalog API boundary returned 401
  without credentials.
- [ ] Supabase migration application and authenticated customer-owned
  multi-transport UAT are still required before this becomes production
  evidence. Existing rows are deliberately reported as `unknown` until then.

## 2026-10-30 — OAuth discovery fail-closed hardening

- [x] Social controls now wait for an explicit provider-discovery response and
  fail closed to email/password on malformed, unavailable, or disabled
  provider state. A fixed loading shell prevents auth-layout movement while
  discovery completes.
- [x] Focused auth/translation/UAT contracts, lint, the 154-suite release
  gate, and the 211-route build passed locally.
- [x] Live Google account chooser evidence displayed TrackMCP branding and
  TrackMCP privacy/terms links.
- [x] PR #744 merged as `c7203a24e417564b044d2846a8aaa7e9481a1550`; hosted CI
  `40974088697` passed and direct/public health probes report that SHA.
- [x] App Runner workflow `40974088720` completed successfully, including the
  provider rollout, read-only production smoke, immutable runtime identity,
  runtime-safety, and live translation-provider checks.
- [ ] This is an application-boundary hardening milestone, not proof of
  new-user onboarding, device-flow return-path, or release-owner acceptance.

## 2026-10-30 — protocol linkage scope hardening

- [x] Durable protocol facts now preserve a bounded server scope used only to
  prevent cross-server linkage joins.
- [x] Protocol request/response matching prefixes opaque handles with the
  service, environment, and server scope. Reused handles across servers no
  longer count as matched pairs.
- [x] Focused analytics, fact-projection, tenant-isolation, and lint checks are
  green. This is an engineering correctness improvement, not production UAT.
- [ ] Verified person identity, business-workflow correlation, and
  customer-owned transport UAT remain outside this change.

## 2026-10-30 — credentialed tenant/auth scope smoke rechecked

- [x] The production read-only authenticated smoke completed **37/37 checks**
  for two distinct workspace keys plus a revoked-key negative fixture.
- [x] Key scope remained bound to the authenticated workspace despite
  conflicting `workspace_id` query parameters. All v2 and legacy analytics
  projections returned authenticated, privacy-safe envelopes for both
  workspaces; API-key Action Queue access remained correctly denied.
- [x] The redacted evidence file is
  `docs/evidence/production-auth-scope-smoke-2026-10-30.json`. No key lifecycle
  mutation, ingest, dashboard mutation, or response body was persisted by the
  smoke.
- [ ] This is not customer-owned transport UAT or a key rotation/revocation
  acceptance. Those external pilot gates remain open.

## 2026-10-30 — active package-version truth aligned

- [x] Active package manifests, setup documentation, pilot smoke defaults, and
  release ledgers now agree on `@trackmcp/sdk@0.1.26`, `@trackmcp/cli@0.1.14`,
  and `trackmcp==0.1.20`.
- [x] Historical package rows remain unchanged and are labeled by their
  original release checkpoint; they are not used as current setup guidance.
- [x] A docs-version contract now checks the active package tables against the
  checked-in manifests and fails if a future release leaves stale active
  versions behind.

## 2026-10-30 — CLI documentation reconciliation deployed

- [x] PR #736 merged to `main` as `2e3212017bca372377ab0c2bb6c6530f6976b08d`.
- [x] TrackMCP CI workflow `40964008474` passed its web/JavaScript, Go, and
  .NET lanes; the local release gate also passed all 154 suites.
- [x] App Runner deployment workflow `40964008580` completed successfully,
  including the immutable release-identity, runtime-safety, production-smoke,
  and live Chinese-translation-provider checks.
- [x] The active docs page, CLI docs page, and production-pilot smoke default
  now advertise the public `@trackmcp/cli@0.1.14` package. Historical package
  rows remain unchanged.

## 2026-10-30 — CLI npm bin entrypoint fix published

- [x] PR #735 merged to `main` as `fac78e7cf7c5baa467fe18b996da0dbb7a01ec3e`.
- [x] `@trackmcp/cli@0.1.14` is publicly available with npm provenance and
  integrity `sha512-O1GJrapjo6w33+KtJsSN4r3hD3F8FVUN3fZAj3Nm5JGab3klCqRQNnszbF97f9E5aYTRe5xbFLFDk7nBk1MAWA==`.
- [x] The entrypoint resolves npm/npx `.bin` symlinks before dispatching, so
  `npx @trackmcp/cli init`, `doctor`, and `--help` no longer exit silently.
  Packed-consumer coverage exercises the real `.bin` path and Node 25 direct
  checks pass.
- [x] Active docs and the production pilot registry default now reference
  `@trackmcp/cli@0.1.14`; historical package entries remain unchanged.
- [ ] This closes the CLI entrypoint regression only. Credentialed customer
  endpoint/key-lifecycle UAT, backup/PITR, privacy approval, and release-owner
  GO/NO-GO remain separate pilot gates.

## 2026-10-30 — first-login auth and marketing translation stabilization

- [x] Deployed App Runner release `3116f2c900e764a341bb5df779aaf0b149268805` (workflow `40955384383`) was observed healthy during rollout; `main` is now `8f9bbcd5f8c37c9e24dcd8abafe4e35c2e375658` after the documentation-only reconciliation merge.
- [x] Social OAuth controls render immediately, and social sign-in no longer waits on the terms checkbox. The email form keeps the terms control checked by default while retaining an explicit opt-out state for credential signup.
- [x] The dashboard retries the Supabase session after the callback, preventing the transient empty “Your workspace is waiting” state that previously forced a second Google attempt.
- [x] Workspace provisioning handles concurrent OAuth callbacks idempotently: unique-slug races load the existing workspace and membership writes are conflict-safe.
- [x] The shared marketing translation runtime now blocks the initial half-translated paint and keeps the selected locale through client-side mutations and scrolling. Live browser verification preserved Simplified Chinese after a full-page scroll.
- [x] Focused regression contracts cover OAuth rendering, callback-session retry, workspace provisioning, and translation hydration; auth, workspace, translation, and dashboard suites pass.
- [ ] Supabase custom auth domain is still required if the provider authorization screen must stop displaying the Supabase callback hostname; this is an external DNS/provider configuration gate, not a frontend claim.

## 2026-10-29 — TrackMCP Google OAuth provider configured in dedicated project

- [x] Created the dedicated Google Cloud project display name `TrackMCP`,
  project ID `trusty-diorama-513117-f6`, under the TrackMCP Google account.
- [x] Created the production web OAuth client with origin
  `https://app.trackmcp.com` and redirect
  `https://qficcofvzidpvkltjkmo.supabase.co/auth/v1/callback`.
- [x] Enabled Google in the production Supabase Auth provider settings and
  registered the TrackMCP account as a Google test user (testing mode).
- [x] Fresh Google browser UAT used `krishnaatmu@gmail.com`, returned to
  `app.trackmcp.com/dashboard`, and loaded the `krishnaatmu` workspace with
  dashboard navigation and data. An earlier transient Cloudflare 502 cleared
  before this verification.
- [ ] Do not use the earlier `samkalp-abhyas` project/client for production;
  it was created during the initial setup before the dedicated TrackMCP
  project was requested.

## 2026-10-29 — public-edge first-ingest smoke aligned with SDK traffic

- [x] The smoke harness now sends the same browser-compatible `User-Agent`
  (`Mozilla/5.0`) used by the published TypeScript, Go, .NET, and Python SDK
  clients. This is a test-harness compatibility correction only; it does not
  weaken authentication or change the application ingest contract.
- [x] PR #726 was squash-merged as `78c4dca33b8b4d5e566562bc2651f6a7c4b9938d`
  after Go, .NET, smoke, and web CI passed. No runtime deployment was required.
- [x] Edge-shaped first-ingest workflow `40896249223` produced artifact
  `12906059482` against `https://app.trackmcp.com`: exactly one bounded
  metadata-only event returned HTTP 200, `accepted_telemetry=true`, and the
  analytics read-back succeeded. The report contains no key, event ID,
  workspace ID, response body, or authorization material.
- [ ] This proves the SDK-shaped public-edge path for the current smoke event;
  it does not close customer-owned endpoint/protocol UAT, key mutation UAT,
  OAuth provider setup, or the separate Cloudflare policy/observability gate.

## 2026-10-29 — direct-origin first-ingest and analytics read-back passed

- [x] Guarded first-ingest smoke `40894964464` produced artifact
  `12907131051` against the trusted App Runner origin
  `https://i95pzq2xh7.ap-south-1.awsapprunner.com` on runtime `32ff5dfe`.
- [x] The smoke accepted exactly one bounded metadata-only event (HTTP 200),
  observed `key-status.accepted_telemetry=true`, and verified analytics
  read-back for the smoke service. The report stores no key, event ID,
  workspace ID, response body, or authorization material.
- [x] The parallel public-edge attempt against `https://app.trackmcp.com`
  timed out before receiving a response and produced no accepted-ingest
  evidence. The supported first-ingest evidence path remains the direct trusted
  App Runner origin; this does not claim Cloudflare write-path behavior.
- [ ] Key creation/rotation/revocation mutation, customer-owned endpoint /
  protocol interoperability, and OAuth provider UAT remain open.

## 2026-10-29 — live authenticated tenant/privacy smoke passed

- [x] Read-only production smoke `40893382834` produced artifact
  `12906111577` against `https://app.trackmcp.com` and immutable runtime
  `32ff5dfef6ec6a59de230c3eed2a98e7c0803b79`.
- [x] All `37/37` checks passed: two workspace key-status checks, both
  conflicting-workspace scope checks, the complete v2 Founder OS read-model
  set for workspaces A and B, legacy analytics/tool-quality/traces projections,
  privacy-safe field inspection, API-key Action Queue denial, and revoked-key
  denial.
- [x] The report contains no keys, workspace IDs, response bodies, or bearer
  material. This is strong live tenant-isolation/read-model evidence.
- [ ] Key creation/rotation/revocation mutation, first accepted ingest,
  customer-owned endpoint/protocol interoperability, and OAuth provider UAT
  remain separate credentialed or external gates; this smoke intentionally did
  not perform those mutations.

## 2026-10-29 — refresh worker freshness gate proven healthy

- [x] Three serialized bounded recovery runs `40890377248`, `40890603525`,
  and `40890888427` completed successfully. They processed `12`, `0`, and `4`
  jobs respectively; every run reported zero failed, retryable, timed-out, or
  unparseable work, with queue lag at or below the 15-minute budget.
- [x] Fresh health evaluation `40891096616` (artifact `12905900486`) reports
  `state=healthy`: evaluation sample count `3`, AWS invocations `4/3`, errors
  `0`, scheduled successes `4/3`, scheduled failures `0`, worker samples
  `4/3`, complete samples `4/4`, worker failures/retries/parse failures `0`,
  and maximum CloudWatch worker lag `867340 ms` against the `900000 ms` budget.
- [x] The worker-freshness and scheduler-cadence gates are now proven for this
  bounded evaluation window. Continue monitoring the scheduled window; this
  does not close backup/PITR, privacy acceptance, credentialed customer UAT,
  OAuth provider setup, or release-owner acceptance.

## 2026-10-29 — OAuth gate live, provider availability still held

- [x] PR #724 was rebased onto the deployed main line and squash-merged as
  `32ff5dfef6ec6a59de230c3eed2a98e7c0803b79`. The source now fail-closes
  Google/GitHub controls when Supabase reports a provider disabled or when
  provider discovery fails; email/password remains the safe fallback.
- [x] Local verification on the merged source passed translation contracts
  (16/16), auth callback/OAuth contracts (7/7), TypeScript, and the 211-route
  production build.
- [x] The explicit App Runner rollout `40888363134` was cancelled during its
  final wait, after the rollout had applied. An uncached browser health probe
  now reports the exact live runtime `32ff5dfef6ec6a59de230c3eed2a98e7c0803b79`;
  the deployment's post-rollout workflow completion is not claimed.
- [x] The live `/api/auth/providers` probe returns
  `{"google":false,"github":false}`, so the shipped UI correctly renders no
  unusable social controls and keeps email/password as the fallback.
- [ ] Supabase still reports `external.google=false` and
  `external.github=false`. Configure the providers and callback URLs in the
  Supabase/provider consoles, then complete new-user, existing-user, and
  `/device?user_code=...` UAT before the next deployment.

## 2026-10-29 — fresh worker-health evaluation remains insufficient (superseded)

- [x] Read-only health workflow `40886442282` completed successfully and
  uploaded artifact `12902757193`.
- [x] The bounded report records `state=insufficient_data`, 5 AWS invocations,
  4 scheduled successes, 1 AWS error, 1 scheduled failure, 4 complete worker
  samples, 0 worker parse failures, 0 worker failures, and 0 worker retries.
- [ ] The worker freshness gate remains pending: the current CloudWatch
  maximum queue lag is `1105645 ms` against the `900000 ms` budget, and the
  application scheduled-sample count is `0/3`. AWS end-to-end cadence is
  proven (`4/3` successes), but this is not sustained freshness evidence.


## 2026-10-29 — OAuth provider configuration audit and fail-closed gate

- [x] Production auth was verified in a real browser at `app.trackmcp.com`:
  sign-in, sign-up, Terms/Privacy enforcement, bounded missing-code callback,
  `/device?user_code=...` preservation, and external-redirect rejection all
  behaved as specified.
- [x] Supabase Auth settings were queried through the connected production
  project using only the public URL and anon key. The authoritative response
  reports `external.email=true`, `external.google=false`, and
  `external.github=false`.
- [x] PR #724 adds `/api/auth/providers` and makes social buttons fail closed
  when Supabase disables a provider or provider discovery fails. It also
  records the audit in `trackmcp-nextjs/docs/AUTH-OAUTH-AUDIT-2026-10-29.md`.
  Hosted CI passed; the PR remains open and is intentionally not merged or
  deployed until provider configuration and real OAuth UAT exist.
- [ ] Google/GitHub provider enablement, new-user onboarding, existing-user
  dashboard access, and authenticated device-flow UAT remain external gates.
- [ ] No SQL migration is required for this integration.

## 2026-10-29 — Chinese localization foundation

- [x] PR #723 keeps English as the deterministic default and replaces silent
  browser-language switching with a non-blocking, dismissible Simplified
  Chinese suggestion. Explicit choices and dismissal persist.
- [x] Translation contracts, focused lint, and the 210-route production build
  passed; the persistent localization ledger and terminology glossary are in
  `trackmcp-nextjs/docs/`.
- [ ] Full page-by-page linguistic review and native-speaker acceptance remain
  open for the existing Chinese localization. Automated translation tests do
  not prove native-level quality.
- [x] The owner cancelled the Chinese SEO/hreflang and Baidu targeting plan
  on 2026-11-06; it is no longer an open work item.

## 2026-10-29 — scheduled rate-limit cleanup secret regression fixed and reverified

- [x] The first post-translation cleanup run (`40854824483`) exposed a real
  regression: the workflow still read the removed legacy GitHub secret, so all
  retries returned HTTP 401 from the internal cleanup endpoint.
- [x] PR #717 (`e2d98e25a07ae177caa374cef73a6f5dbd05ba60`) changed the workflow
  to read the dedicated refresh-worker secret from AWS Secrets Manager, mask it
  in the runner log, and fail closed when the secret is unavailable. Contract
  coverage now prevents the legacy secret from returning.
- [x] Hosted CI run `40868109959` passed (`web-and-javascript`, Go, and .NET).
  The full local release gate passed 154 suites before merge.
- [x] Post-merge workflow runs `40868577591` and `40868586652` both completed
  successfully against `main`. Their bounded endpoint responses were HTTP 200
  with `deleted_count` values of 16 and 0; the authorization header was
  masked in both logs.
- [ ] This operational fix does not close the overall pilot HOLD. Worker
  freshness-window evidence, backup/PITR, privacy acceptance, customer-owned
  protocol/UAT, translation-policy acceptance, and release-owner GO/NO-GO
  remain separate gates.

## 2026-10-29 — public language selector fix deployed and verified

- [x] PR #715 (`b98c6f41cabdb12f976291c4160ac581423d3461`) fixed the public
  navigation gap by rendering the shared language selector beside “Sign in”.
- [x] Main CI `40850990551` and App Runner deployment `40850990485` passed.
  Production smoke covered the public docs, SDK pages, sitemap, immutable
  release identity, and feature-claim boundaries; the live health endpoint
  reports the exact deployed SHA.
- [x] Direct origin and public-domain HTML both contain the language selector
  and “Language: English”, while the AWS-backed Chinese translation endpoint
  remains live and fail-closed.
- [ ] This is a navigation/runtime milestone only. It does not close the
  worker freshness, backup/PITR, privacy acceptance, customer-owned
  protocol/UAT, translation-policy, or release-owner GO/NO-GO gates.

## 2026-10-29 — Chinese translation runtime merged, deployed, and verified

- [x] PR #712 (`5eb5799b74e88e7b9cb05a24b4fef1fe52cf94c4`) added the shared
  Simplified Chinese runtime, route-transition coverage, provider quality
  checks, translation audits, and the AWS-backed `/api/translation` path.
- [x] Main CI `40848157886` and App Runner deployment `40848157943` passed.
  The direct App Runner origin reports the exact deployed SHA, and the
  deployment's immutable identity, production smoke, runtime-safety checks,
  and live Chinese translation audit completed successfully.
- [x] Direct production-origin probe returned HTTP 200 with a Simplified
  Chinese translation from the configured AWS provider. English remains the
  canonical source language; the runtime remains fail-closed for unavailable
  or invalid provider output.
- [ ] This does not close the overall pilot HOLD. Provider policy/linguistic
  acceptance, backup/PITR, privacy acceptance, worker freshness,
  customer-owned protocol/UAT, and release-owner GO/NO-GO remain separate
  gates.

## 2026-10-29 — latest worker-health recheck remains an explicit warning

- [x] Manual refresh-health evaluation `40848128417` completed successfully
  against `main`; artifact `12885673154` reports scheduler cadence proven with
  4 invocations, 0 errors, and 4 scheduled end-to-end successes. The current
  worker samples contain 0 failed, 0 retryable, and 0 incomplete runs.
- [x] The latest scheduled sample is within the 15-minute budget
  (`179222 ms` queue lag), and the four AWS worker samples are complete. This
  confirms that the post-fix worker path is operating; it is not a blanket
  freshness pass.
- [ ] The report remains `state=warning` because AWS still exposes a rolling
  maximum queue lag of `10606459 ms` from an older sample, so
  `worker_freshness_gate` is still `pending` even though the current sample is
  clean. The freshness gate stays open until the bounded AWS window rolls
  forward and at least three current in-budget samples are reflected there.
- [ ] Backup/PITR, privacy acceptance, customer-owned protocol/UAT, and the
  release-owner GO/NO-GO decision remain independent HOLD gates.

## 2026-10-29 — homepage responsive polish deployed and verified

- [x] PR #710 (`e0629ea1d02331a1c9cd26eb82d61bfe0a93529f`) shipped the three
  requested homepage fixes in one focused release: the CLI command box is
  capped at `18rem` on narrow screens, the desktop-only hero bridge/gray strip
  is hidden below the mobile breakpoint, and the homepage heading/root title
  now says “Understand how your MCP is being used.”
- [x] The mobile-layout contract covers both the narrow CLI width and the
  phone-only bridge boundary. The full local release gate passed 152 suites;
  lint and the production build passed, generating 209 routes.
- [x] Hosted TrackMCP CI `40845415274`, App Runner deployment
  `40845415688`, and authenticated production smoke `40846362114` passed.
  Direct App Runner `/api/health` reports the exact deployed SHA, and the
  public homepage returned 200 with desktop and iPhone browser user agents.
- [ ] This is a UX/runtime milestone only. It does not close the worker
  freshness, backup/PITR, privacy acceptance, customer-owned protocol/UAT, or
  release-owner GO/NO-GO gates below.

## 2026-10-29 — TrackMCP social-auth path implemented with safe redirects

- [x] PR #708 (`03488cb67727c7fdf4b06b11d721bd06c884045a`) deployed the
  sign-in and sign-up Google/GitHub path through Supabase Auth's
  authorization-code/PKCE flow. The callback exchanges only the short-lived
  code server-side, bounds provider errors, and accepts only same-origin
  internal `next` paths; regression coverage passes for open-redirect,
  provider-error, and missing-code boundaries. App Runner deployment workflow
  `40842716127` passed the release gate, rollout, immutable runtime identity,
  runtime safety, and redacted production smoke checks; mainline CI
  `40842716152` also passed.
- [x] Live checks against runtime `03488cb67727c7fdf4b06b11d721bd06c884045a`
  returned HTTP 200 for `/signin` and `/docs/authentication`; the callback
  reduced an external `next` value to `/dashboard` and preserved only bounded
  provider error codes. The public hostname returned 200 for both pages too.
- [x] Authentication documentation explains the one-time Supabase provider
  and callback configuration, secure secret placement, and the distinction
  between TrackMCP account sign-in and customer MCP OAuth.
- [ ] This implements the TrackMCP account-auth path but does not prove that
  Google/GitHub providers are enabled in the production Supabase project, and
  it does not enable customer MCP token exchange, refresh, consent, or
  revocation. Provider configuration and credentialed UAT remain external.

## 2026-10-29 — submission attribution deployed and verified

- [x] PR #707 (`ed0ea99fb524feac67b7fb6bb59a8c91ff720e68`) deployed the
  actionable submission-attribution flow. App Runner deployment workflow
  `40840163412` passed its release gate, rollout, immutable runtime identity,
  runtime safety, and production smoke checks; `/api/health` reports the exact
  deployed SHA.
- [x] The public `/submit-mcp` route and trusted origin both return HTTP 200;
  the live HTML contains the self-reported source and private-share guidance.
  The redacted production smoke passed 36 checks with 2 intentional write/key
  skips and no failures. No production submission was created by this check.
- [ ] Migration parity and a disposable authenticated submission write remain
  required before claiming end-to-end persistence evidence; self-reported
  attribution remains advisory, not verified identity or backlink evidence.

## 2026-10-29 — submission attribution made actionable and privacy-bounded

- [x] The public submission flow now captures a bounded self-reported source
  category for private-share referrals that browsers cannot reveal, preserves
  first-touch context, and lets current UTM/referrer evidence override stale
  last-touch storage. The read-only latest-50 SQL report uses explicit
  self-report, campaign, referrer, then browser-unknown precedence.
- [x] Server normalization rejects email-like, credential-shaped, token-like,
  and private-key-shaped free-text details before persistence. The migration
  remains nullable and object-only; no backfill or raw payload capture was
  added. Submission attribution tests now cover the privacy boundary and all
  11 focused tests pass.
- [ ] This source change is not a production deployment or owner acceptance.
  Run migration parity and the production submission smoke after publication;
  do not treat self-reported source as verified identity or a backlink.

## 2026-10-29 — current worker-health recheck

- [x] Health run `40837179614` completed successfully against current `main`.
  The report now has no `worker_failures_observed` reason: the latest bounded
  worker evidence is clean, including `40836789883` (12 processed, 0 failed,
  0 retryable, `537100 ms` lag) and `40837088531` (0 processed, 0 failed,
  0 retryable, `0 ms` lag).
- [x] AWS scheduler cadence remains proven: 4 invocations, 0 errors, and 4
  scheduled end-to-end successes. The report is explicit that this does not
  prove worker freshness yet.
- [ ] The freshness state remains **warning**, now for only
  `freshness_budget_exceeded` and `aws_worker_freshness_not_proven`: two older
  stale samples and an older `10540402 ms` AWS worker-lag datapoint remain in
  the bounded window. Keep the gate open until the window rolls forward and
  at least three current in-budget worker samples are reflected by AWS
  metrics; do not relabel this warning as healthy.

## 2026-10-29 — backup/PITR recovery control added

- [x] Added [`FOUNDER-OS-BACKUP-RECOVERY-RUNBOOK.md`](FOUNDER-OS-BACKUP-RECOVERY-RUNBOOK.md)
  with the Free-plan boundary, explicit RPO/RTO limits, non-destructive
  logical-export procedure, disposable restore rehearsal, rollback order, and
  acceptance criteria. A contract test protects against accidentally claiming
  automated backup/PITR coverage or storing secrets in evidence.
- [ ] This is an engineering control, not provider evidence. Supabase backup/
  PITR enablement or an explicit release-owner accepted limitation, named
  recovery operator, and completed restore rehearsal remain required before
  the backup gate can be marked complete.

## 2026-10-29 — post-fix worker window recheck

- [x] Three additional worker runs after PR #702 are clean: `40833999710`
  processed 4/4 successfully with no retryable or failed jobs and
  `712385 ms` maximum queue lag; `40834033933` observed no backlog; and
  `40834069509` processed 4/4 successfully with no retryable or failed jobs
  and `755497 ms` maximum queue lag.
- [x] The deployed runtime remains healthy at `0627a890`; no new
  `fact_projection` retry or worker failure has appeared after the migration
  compatibility fix.
- [ ] Health report `40834185194` remains **warning** because the bounded
  one-hour evaluation still contains historical pre-fix stale/failure samples
  and the AWS rolling metric still contains an older high-lag datapoint. This
  is an operational window condition, not a newly observed handler failure;
  the freshness gate remains open until the window is clean.

## 2026-10-29 — refresh-worker compatibility fix deployed and verified

- [x] PR #702 (`0627a8904efebaa66ac01c5a34ed41e3c8ca8c37`) added the
  account-identity-version compatibility fallback to the background fact
  projection worker, matching the existing ingest and analytics fallback for
  the same additive migration. Focused regression coverage, TypeScript,
  ESLint, and the hosted web/SDK/Go/.NET checks all passed.
- [x] App Runner deployment workflow `40832252214` completed successfully.
  Production smoke, immutable release identity, runtime safety, artifact
  uploads, and the live origin health check all passed; `/api/health` reports
  the exact runtime `0627a8904efebaa66ac01c5a34ed41e3c8ca8c37`.
- [x] Fresh worker acceptance run `40833086452` against that runtime completed
  with 5 processed, 5 succeeded, 0 retryable, 0 failed, 0 unparseable
  responses, and no retryable error codes or kinds. This closes the observed
  `fact_projection` retry defect. The sample still reports `stale` freshness
  because its maximum queue age was `1138020 ms`; it does not replace the
  required clean scheduled freshness window.
- [ ] Release remains **HOLD** for the external/manual gates below: the
  scheduled worker-freshness window, backup/PITR, privacy acceptance,
  customer-owned endpoint/key-lifecycle UAT, protocol-boundary sign-off,
  Google indexing progression, external blog backlinks, and release-owner
  GO/NO-GO. No production retry is being hidden or reclassified as healthy.

## 2026-10-29 — final live SEO evidence and post-deploy worker recheck

- [x] App Runner deployment workflow `40817742133` completed successfully
  for runtime `07dea11535311179b83f1bff7010f9c3b074fc7d`, including rollout,
  production smoke, immutable release identity, and runtime-safety checks.
- [x] The live SEO re-audit covered 108 blog routes (107 articles plus the
  releases index) on both the public hostname and trusted origin: 108/108
  returned 200, had one H1, unique title/description, exact HTTPS canonical,
  complete Open Graph/Twitter metadata, no accidental noindex, and visible
  read-time markers. Article JSON-LD was 107/107, BreadcrumbList 108/108,
  FAQPage 77/77 where FAQs are present, and image alt coverage was 107/107.
- [x] The crawl found 367 internal targets with zero broken or redirecting
  responses and 71 external targets with zero confirmed 4xx/5xx responses.
  The stale adoption path remains a deliberate one-hop 301 to the canonical
  workflow-completion article; it is absent from content links and the sitemap.
- [x] Sitemap/robots checks remain clean: 151 unique HTTPS sitemap URLs,
  public blog/docs/product paths allowed, private `/admin` and `/api/` paths
  protected, and the HTTPS sitemap declared for Google and the explicitly
  allowed search/AI crawlers.
- [x] The audit evidence update was merged as PR #699, main commit
  `336e1049a72bcf91b39c00218e2cf485a8a430ee`; mainline CI
  `40819480056` completed successfully. No application source change was
  required by the crawl.
- [x] Post-deploy worker run `40818690734` completed with a clean bounded
  no-backlog summary (processed 0, retryable 0, failed 0, maximum queue lag
  0 ms). This is a clean point sample, not yet the required three-sample
  scheduled freshness window.
- [ ] Release remains **HOLD** for Google indexing progression, external blog
  backlinks, the scheduled worker-freshness window, backup/PITR, privacy
  acceptance, customer-owned endpoint/key-lifecycle UAT, protocol boundaries,
  and release-owner GO/NO-GO. Search Console currently shows 79 indexed and
  2,301 not indexed property-wide; its visible Links report shows 123 external
  links and 26 linking sites, with the homepage as the only top-linked-page
  target. No blog backlink or external-index backlink count is claimed.

## 2026-10-29 — fresh worker-health evaluation and retryable-kind diagnostics

- [x] Health run `40816871097` completed against current `main` with artifact
  `12873300062`. The result remains **warning**, not green: AWS cadence is
  proven (4 invocations, 0 errors, 4 end-to-end successes), but worker
  freshness is not proven (`962905 ms` maximum AWS queue lag versus the
  `900000 ms` budget) and the bounded evaluation contains retryable/stale
  work.
- [x] The health report is explicit about the retry class:
  `handler_failure` occurred in recovered worker artifact `12872467824` from
  run `40816916268` (2 retryable jobs, maximum queue lag `1048892 ms`). No
  handler detail, payload, URL, credential, or workspace identifier was
  exposed.
- [x] The next runtime change adds a bounded `retryable_error_kinds` histogram
  beside the existing error-code histogram, so the next fresh artifact can
  identify the failing projection family without weakening privacy or the
  freshness gate. Focused tests and the full 152-suite release gate pass.
- [ ] Deploy this diagnostic change and collect a fresh artifact before making
  any handler-specific fix; the current warning remains authoritative.

## 2026-10-29 — bounded refresh diagnostics deployed

- [x] PR #695 (`dd6e554463ca0658c60d435c1cb0022bf043dd10`) was merged to
  `main` after all hosted CI checks passed. The local release gate passed 152
  suites, and local lint, build, and TypeScript checks passed.
- [x] App Runner deployment workflow `40815048476` completed successfully,
  including the production smoke, running-release identity, and runtime-safety
  checks. Direct origin `/`, `/blog`, and `/api/health` returned HTTP 200;
  `/api/health` reported the exact release SHA `dd6e554463ca0658c60d435c1cb0022bf043dd10`.
- [ ] The deployment does not close the worker-freshness gate. A fresh bounded
  health evaluation with zero retryable/failed rows and queue lag within
  `900000 ms` is still required; the existing warning remains authoritative.

## 2026-10-29 — refresh retryable diagnostics and active-gate reconciliation

- [x] The bounded refresh batch result now exposes a capped
  `retryable_error_codes` histogram containing only sanitized error-code labels;
  it never includes handler detail, URLs, credentials, payloads, or workspace
  identifiers. The worker unit test and scheduled-worker workflow contract test
  cover the boundary, and the scheduled artifact aggregates the counts with a
  per-code cap.
- [x] The active worker-freshness row now points at the latest health artifact
  `12870578168` from run `40812789576`, rather than the older PASS artifact. The
  current state is **HOLD / warning**: AWS cadence is proven, but the latest
  evaluation contains retryable/stale work and `977319 ms` maximum queue lag
  against the `900000 ms` budget.
- [ ] A runtime deployment and one or more fresh scheduled samples are still
  required before this diagnostic can explain the next retryable code and the
  freshness gate can be reconsidered. No warning is being converted to green by
  this instrumentation change.

## 2026-10-29 — refresh scheduler re-enabled and freshness rechecked

- [x] Re-ran the reviewed refresh-scheduler deployment with the five-minute
  EventBridge schedule explicitly enabled and metadata-only evidence collection
  enabled. Workflow `40812206669` completed successfully; its AWS evidence
  showed four consecutive five-minute Lambda invocations with zero Lambda
  errors and four scheduled end-to-end successes.
- [x] Two bounded manual recovery runs (`40811957061` and `40811959309`)
  completed successfully after the schedule reconciliation. Their redacted
  summaries reported no terminal failures; the observed queue lag was within
  budget for the work-bearing slice and no backlog was observed on the second
  slice.
- [ ] Health run `40812789576` still reports `warning`, not a pass. AWS
  cadence and end-to-end gates are proven, but the latest CloudWatch worker
  freshness sample reports `977319 ms` against the `900000 ms` budget and the
  evaluation window still contains a retryable/stale scheduled row. Keep the
  release gate open until a subsequent clean AWS worker-freshness window proves
  three in-budget samples with no retryable/failed work.

## 2026-10-29 — optional PostHog delay deployed and production rechecked

- [x] PR `#690` delayed optional PostHog recorder/survey initialization behind
  a 10-second timer and idle callback. The existing bounded event queue and
  privacy configuration remain in place; the change affects only optional
  marketing telemetry, not article rendering or product analytics contracts.
- [x] PR `#690` was squash-merged as
  `5a742ec2856fea22acfc51e11d830f759f4a1c48`. Hosted CI
  `40809475611` passed web/JavaScript, Go, and .NET. App Runner deployment
  `40809475613` passed the release gate, image binding, rollout, read-only
  production smoke, immutable identity, runtime-safety checks, and evidence
  uploads.
- [x] The live health endpoint reports HTTP 200 and immutable runtime
  `5a742ec2856fea22acfc51e11d830f759f4a1c48`.
- [x] The full local release gate passed **152 suites** before publication;
  the focused PostHog contract, ESLint, production build (209 routes), and
  SEO audit also passed.
- [x] A cold production Lighthouse run against the deployed App Runner
  article returned performance 0.76, SEO 1.00, accessibility 0.96, LCP 6.1 s,
  CLS 0, TBT 80 ms, and TTFB 80 ms. This confirms the new runtime is live and
  lowers blocking time, but does **not** close the LCP/Core Web Vitals risk;
  cold-origin variability and remaining third-party payload are still open.
- [ ] Google indexing progression, external blog backlinks, Supabase
  backup/PITR, privacy acceptance, customer-owned endpoint/key-lifecycle UAT,
  protocol boundaries, optional Go/.NET publication, refresh-health clean
  window, and release-owner GO/NO-GO remain separate open gates.

## 2026-10-29 — production analytics deferral and readiness reconciliation

- [x] Current source and deployed runtime are `origin/main` at
  `fe0d2cd1f5cde059cfc9546b983a575103b0df52`. PR `#688` moved optional GA4
  loading from `afterInteractive` to `lazyOnload`; App Runner deployment
  `40807491324` passed its release gate, rollout, read-only smoke, immutable
  identity, and runtime-safety checks.
- [x] The deployed App Runner health endpoint reports immutable runtime
  `fe0d2cd1f5cde059cfc9546b983a575103b0df52`.
- [x] `npm run test:release-gate` passed all **152 suites** on the current
  source. TypeScript, lint, production build (209 routes), and local plus
  origin SEO audits also pass.
- [x] A representative production Lighthouse run after deployment measured
  performance 0.76, SEO 1.00, accessibility 0.96, LCP 5.2 s, CLS 0, and TBT
  220 ms. Local production-build Lighthouse measured 0.9 s LCP and 0 ms TBT.
  The production result is improved but not a universal Core Web Vitals pass.
- [x] Live SEO evidence is recorded in
  `docs/seo/trackmcp-live-seo-backlink-audit-2026-10-29.md`: all 107 article
  pages passed status, metadata, canonical, structured-data, image-alt, and
  internal-link checks; sitemap and robots are valid.
- [x] Refresh health artifact `12868310137` from run `40804980639` proves the
  production source-of-truth gates: AWS scheduler cadence (3 invocations, 0
  errors), AWS end-to-end cadence (3 successes, 0 failures), and worker
  freshness (3 complete samples, no failed/retryable work, max queue lag
  863743 ms within the 900000 ms budget).
- [ ] The aggregate refresh report remains `warning` while the two pre-fix
  manual recovery rows (`40804079540` and `40804146163`) remain in its one-hour
  diagnostic window. They stay visible by design; close this operational gate
  only after a clean evaluation window, not by filtering historical evidence.
- [ ] Google indexing progression, external blog backlinks, Supabase
  backup/PITR, privacy acceptance, customer-owned endpoint/key-lifecycle UAT,
  protocol boundaries, optional Go/.NET publication, and release-owner GO/NO-GO
  remain separate open gates.

## 2026-10-29 — coordinated SDK release train published

- [x] PR `#681` fixed the clean-runner publication workflow so Python wheel
  and sdist artifacts are built and validated before the repository-wide
  release audit. Hosted checks passed and the PR was squash-merged as
  `d7e5a527d9883495048562a6d04252845d80fef2`.
- [x] Publication workflow `40801454555` completed successfully from merged
  `main`, including package audit, registry preflight, npm/PyPI publication,
  public metadata verification, and provenance attestations.
- [x] Public registry verification: `@trackmcp/sdk@0.1.26` is on npm with
  integrity `sha512-uU6C/2FdElACU805Kn4sC780Ap4ZXkJZhwEuag/R16yxvFEQCwYZc3Mw8GHSPSt6igPRcZ3wkmmubEMUPs0Btw==`;
  `trackmcp==0.1.20` is on PyPI with wheel SHA-256
  `738e6ca64fb5ea91b80bfe1fc9a88457783cc7e5fc264b5f8e122347922aae07` and
  sdist SHA-256 `ce4f645b7cc414b9087cf12f11581b14e502e1ff6df4274fe01907e9907ce4d0`.
- [x] At the 2026-10-29 train cutoff, `@trackmcp/cli@0.1.12` was the unchanged
  published baseline; the separate 2026-10-30 entrypoint patch subsequently
  published `@trackmcp/cli@0.1.14` and superseded that active baseline.
- [ ] This closes package publication for the train only. Scheduler cadence,
  production LCP, Supabase postflight/backup evidence, customer-owned
  endpoint UAT, and release-owner GO/NO-GO remain open gates.

## 2026-10-29 — refresh scheduler retry deployment and cadence gate

- [x] Fresh AWS health run `40797136189` exposed a real reliability gap rather
  than a false green: the bounded 20-minute evidence window contained 9
  scheduler errors across 10 invocations, so the cadence gate remained open.
- [x] Added bounded 100ms/300ms retries for transient refresh-worker HTTP
  responses (`429`, `500`, `502`, `503`, `504`). The retry path preserves the
  existing timeout, bearer authentication, four-batch scheduled fan-out,
  bounded payload, and metadata-only logging. Persistent failures still fail
  closed and emit the existing failure metric.
- [x] Focused scheduler tests passed, the full **151-suite** release gate
  passed, lint passed, and the production build generated **209 routes**.
- [x] PR `#678` passed hosted web/JavaScript, Go, .NET, and preview checks and
  was squash-merged as `d5f8fa3d8da4c94a599cbfb7c1fbdbc6cea3a987`. The normal
  push deployment `40797867206` succeeded, and the explicit schedule-enable
  deployment `40798073578` succeeded with the five-minute schedule enabled.
- [x] App Runner now serves immutable release `d5f8fa3d8da4c94a599cbfb7c1fbdbc6cea3a987`; `/api/health` returned HTTP 200 with that SHA.
- [ ] The first post-deploy health run `40798356335` is correctly **not a
  pass**: it reports `insufficient_data` because the window still includes
  pre-fix failures, with 2 scheduled successes, 5 historical errors, and only
  1 scheduled worker sample. Re-run after three clean scheduled windows and
  close this gate only when scheduler errors are zero, scheduled successes and
  worker freshness meet their minimum samples, and queue lag remains bounded.

## 2026-10-29 — optional analytics deferred from the article render path

- [x] PR `#674` (`codex/defer-posthog-analytics`) passed hosted web/JavaScript,
  Go, and .NET checks and was squash-merged as
  `813411f36a9f61f6ea1b707e3d18932a577a0df6`. It moved PostHog initialization
  and the existing privacy configuration behind a dynamic idle loader while
  keeping analytics fail-open.
- [x] PR `#675` (`codex/posthog-idle-queue`) passed the same hosted checks and
  was squash-merged as `d89f58587bca4e81e7efa32f277c196e982d87b8`. Marketing
  pageview and identity events now queue until that idle loader runs, so an
  event cannot pull the optional SDK into the initial hydration path.
- [x] App Runner deployment `40796109807` now serves immutable release
  `d89f58587bca4e81e7efa32f277c196e982d87b8` and the health endpoint returns
  HTTP 200 with that SHA. The representative live article measures roughly
  0.79 mobile performance, 4.36s LCP, 0.0025 CLS, 266ms TBT, 695ms TTFB, and
  SEO 1.0.
- [ ] PostHog recorder/surveys and Google Analytics still load after the idle
  window by design. The remaining production performance risk is third-party
  analytics cost plus origin latency; this milestone does not claim perfect
  Core Web Vitals.

## 2026-10-29 — blog render-path performance hardening

- [x] The optional Fontshare stylesheet no longer blocks the initial server
  render. `FontshareLoader` loads Satoshi after hydration while the bundled
  Inter face remains the first-paint fallback, so article content does not
  wait on a third-party CSS request.
- [x] Added `test:font-loading-contract`, which fails if the root layout adds
  the render-blocking Fontshare stylesheet back or removes the post-hydration
  loader marker.
- [x] Local Lighthouse against the representative blog article improved to
  approximately 0.91s LCP on both the 390px mobile and 1350px desktop profiles
  (SEO 1.0, CLS 0, TBT 0 in the local production build).
- [x] The complete local release gate passed **150 suites**, lint passed, and
  the production build generated **209 routes**.
- [x] PR `#672` (`codex/perf-font-loading`) passed hosted web/JavaScript, Go,
  and .NET checks and was squash-merged as
  `2e2211d888b782c88988011960d3deb20261b221`. Main CI `40792706866` and App
  Runner deployment `40792706931` completed successfully; the health endpoint
  reports the same immutable release SHA.
- [x] A fresh production Lighthouse run confirms the Fontshare request is no
  longer render-blocking. The representative mobile page remains at roughly
  0.72 performance with 5.96s LCP (TTFB and third-party JavaScript dominate),
  so the overall production LCP risk remains open and is not being claimed as
  resolved by this patch.

Last updated: 2026-10-29 (main `5a742ec2`; deployed application `5a742ec2` and App Runner health are healthy; optional PostHog initialization is delayed but production LCP remains above target on the representative cold run; customer-owned endpoint/protocol UAT, privacy acceptance, backup/PITR posture, migration postflight, indexing/backlinks, refresh-health clean window, and release-owner GO/NO-GO remain open)

## 2026-10-29 — identity-version release deployed

- [x] PR `#665` (`codex/telemetry-metadata-boundary`) passed hosted web/JavaScript,
  Go, and .NET checks and was squash-merged as `9c46a1a5e0232c43c72b70464977ec69f3669515`.
- [x] Main CI `40786382724` passed. App Runner deployment `40786382710`
  completed its release gate, rollout, read-only production smoke, immutable
  release-identity check, and runtime-safety checks.
- [x] The production health endpoint returned HTTP 200 with
  `release_sha=9c46a1a5e0232c43c72b70464977ec69f3669515` after rollout.
- [ ] The additive Supabase migration
  `20261029000002_account_identity_version.sql` remains review-only and was not
  applied from this checkout. Apply it through the reviewed production change
  process, then run the account-identity and migration-parity postflight SQL.

## 2026-10-29 — authenticated production smoke follow-up

- [x] Authenticated smoke run `40787271857` reached the live release and
  verified both workspace key-status responses, conflicting-workspace query
  isolation, and the first workspace's Founder OS read-model privacy checks.
- [x] The run failed closed after a bounded request timeout before completing
  the second workspace/legacy-model and revoked-key checks. The redacted
  artifact records no key, workspace ID, response body, or authorization
  material. This historical failure was resolved by the bounded analytics
  projection cache and the green rerun recorded below.

## 2026-10-29 — analytics projection cache hardening

- [x] The authenticated analytics projection now uses a process-local,
  workspace/query-scoped cache with a two-second TTL and a 64-entry cap. Every
  request authenticates first; API-key cache scopes use a one-way key hash, and
  no response is shared across Supabase client instances.
- [x] This prevents the twelve analytics-backed v2 routes from repeating the
  same bounded event/history/catalog scans during a dashboard load, while the
  short TTL preserves near-real-time behavior and the existing bounded data
  contract.
- [x] Targeted analytics, v2 tenant-isolation, TypeScript, ESLint, full
  **149-suite** release gate, and production build checks passed.
- [x] The authenticated production smoke was rerun after deployment; the prior
  timeout is retained as historical evidence and is superseded by the green
  38-check artifact recorded in the next section.

## 2026-10-29 — authenticated smoke rerun passed

- [x] Authenticated smoke workflow `40789610787` passed against the deployed
  release `8a3aee175ddc8fb819e5cf1c3cfd6e71ff635408` with redacted artifact
  `12861116605`.
- [x] All **38** checks passed: both workspace key-status responses, conflicting
  workspace-query isolation, all 24 Founder OS v2 read models, all six legacy
  read models, both API-key action-queue denials, and revoked-key rejection.
- [x] The prior timeout gate is closed for this release. The smoke remains
  read-only and does not replace the Supabase RLS postflight, customer-owned
  endpoint UAT, or key lifecycle write smoke.

## 2026-10-29 — account identity derivation version published

- [x] Added the additive `account_identity_version` contract with the current
  namespace `sha256-v1`. Existing hashed account keys are backfilled to this
  namespace by the review-only migration; future resolver rotations must use a
  new explicit version instead of silently joining pseudonym spaces.
- [x] Ingest normalization, persistence, refresh projections, semantic facts,
  analytics history, account activity, growth, per-tool adoption, and account
  detail maps now namespace identities by version. Legacy rows without the
  column remain readable as `sha256-v1` during the migration window.
- [x] TypeScript, Go, Python, and .NET SDKs emit `sha256-v1` whenever their
  local resolver produces an account key. Resolver failures remain unresolved
  and never emit a partial identity.
- [x] Focused validation, ingest integration, migration-contract, TypeScript
  SDK, Go, and Python identity tests pass. The migration has not been applied
  to production from this checkout; Supabase postflight and reviewed execution
  remain external gates.

## 2026-10-29 — ingest payload privacy negatives hardened

- [x] The authenticated ingest boundary now drops or replaces payload values
  containing email addresses, IPv4/IPv6 network addresses, full HTTP(S) URLs,
  and arbitrary exception/stack fields. Named privacy keys are redacted even
  when their values are nested objects.
- [x] Focused validation coverage passed 15/15 tests, ingest integration
  coverage passed 14/14, TypeScript type-check and targeted ESLint passed.
- [ ] This is engineering boundary evidence only. It does not approve payload
  capture, change retention policy, or close the production privacy-acceptance
  gate.

## 2026-10-29 — reserved ingest metadata and nested payload boundary hardened

- [x] The authenticated ingest boundary now applies an explicit allowlist to
  the reserved `_trackmcp` metadata namespace. Unknown metadata keys and
  nested objects are dropped before persistence; approved enum, boolean,
  numeric, and capability-list values remain bounded and privacy-safe.
- [x] All arbitrary payload trees now have server-side depth, key-count,
  array-count, node-count, string, and byte limits. Oversized shapes produce
  bounded truncation markers rather than crossing the raw event boundary.
- [x] Focused validation coverage passed 14/14 tests, ingest integration
  coverage passed 14/14, TypeScript type-check and targeted ESLint passed.
- [ ] This closes the engineering allowlist/bounds gap only. It does not
  authorize payload capture, close privacy acceptance, or replace the pending
  production storage/recovery review.

## 2026-10-29 — retention preview worker published live

- [x] PR `#656` merged as
  `2ac9580b1fb5403d4854559337e24b49fb5fb0a0`; hosted PR CI `40765171341`,
  main CI `40765865769`, and App Runner deploy `40765865842` passed.
- [x] The live origin returned HTTP 200 for `/`, `/docs`, and `/api/health`,
  with `/api/health` reporting the exact runtime SHA above.
- [x] The release gate passed **149 suites**, lint passed, and the production
  build passed. The retention preview remains read-only and does not create a
  destructive cleanup claim.

## 2026-10-29 — retention preview boundary implemented

- [x] Added a pure, typed retention-preview worker covering all four v1
  datasets. Plans are workspace-bound and policy-versioned; cutoffs are
  derived from one fixed `as_of` timestamp; batches are bounded, resumable,
  abortable, and audit-required; no raw payloads are read or written by the
  worker.
- [x] Added focused release-gate coverage for invalid plans/scopes, cutoff
  calculation, opaque cursor progression, bounded counts, abort/resume, audit
  completion, and the explicit no-delete policy.
- [ ] Retention remains preview-only. A reviewed storage adapter, approved
  scheduler/dead-letter/recovery procedure, and privacy/release-owner approval
  are still required before destructive execution can be enabled.

## 2026-10-29 — PR #654 runtime and ledger reconciliation

- [x] PR `#654` merged the synthetic-evidence boundary as
  `c492dac0c9a3ec57fcc2afc7a45baddf160b7a68`. Hosted main CI `40760941766`
  and App Runner deployment `40760941895` passed their release gates,
  rollout, immutable identity, read-only smoke, and runtime-safety checks.
- [x] Direct origin checks for `/`, `/docs`, and `/api/health` returned HTTP
  200; `/api/health` reported the exact runtime SHA above.
- [x] This ledger, the concise snapshot, the pilot gap ledger, and the local
  handoff now share one current source/runtime pointer. Open external gates
  remain unchanged.

## 2026-10-29 — synthetic reliability evidence boundary published

- [x] Alert incident responses now include a server-derived `evidence_kind`
  classification (`customer` or `synthetic`). The classifier recognizes both
  the retained `canary` environment and the bounded `p1-05-canary-probe`
  identity segment without reading or exposing payloads.
- [x] The dashboard retains its visible synthetic-canary banner and now uses
  the API classification as an additional fail-closed signal. API, serializer,
  dashboard, and docs contracts cover tenant scope, secret suppression, and
  composite canary identities.
- [ ] Release-owner acceptance is still required before treating historical
  synthetic rows as fully cleared pilot data. This milestone closes the
  engineering presentation boundary; it does not relabel synthetic evidence as
  customer health or delete retained rows.

## 2026-10-29 — lineage milestone published live

- [x] PR `#650` merged as `4ed1c33e32623489cf3099bb7a7a8659f95b2ad9` after
  hosted web/JavaScript, Go, and .NET CI `40752134106` passed.
- [x] Main CI `40752715192` passed all three lanes. App Runner deployment
  `40752715423` passed the release gate, rollout, read-only production smoke,
  immutable runtime identity, and runtime-safety checks.
- [x] Direct origin checks for `/`, `/docs`, and `/api/health` returned HTTP
  200; `/api/health` reported the exact runtime SHA `4ed1c33e32623489cf3099bb7a7a8659f95b2ad9`.
- [ ] This publishes the bounded catalog predecessor read model; it does not
  close the explicitly listed external release gates below.

## 2026-10-29 — post-publication release-gate recheck

- [x] The current `main` checkout was revalidated after the lineage and
  readiness-record merges: `npm run test:release-gate` passed all **148
  suites**, including the privacy, tenant-isolation, protocol, OTLP, package,
  docs-navigation, dashboard, and external-gate contract families.
- [x] `npm run lint` passed and `npm run build` generated **178 routes**.
  `git diff --check` remains clean for tracked product files.
- [x] No new runtime deployment was required for this recheck because the
  source change since the live image is documentation-only; App Runner remains
  verified at immutable runtime `4ed1c33e` by deployment `40752715423`.
- [ ] The recheck does not convert operator-owned decisions or credentialed
  UAT into engineering evidence: release-owner GO/NO-GO, Supabase backup/PITR,
  privacy deletion acceptance, customer-owned endpoint/key-lifecycle UAT,
  transport-owned reconnect/OAuth interoperability, scheduler cadence, and
  optional Go/.NET registry publication remain explicitly open.

## 2026-10-29 — privacy deletion execution engine added

- [x] Added a separately typed destructive worker boundary with bounded,
  resumable dataset batches, abort handling, request-bound confirmation, and
  idempotency requirements for the storage adapter.
- [x] The worker requires a `processing` plan, distinct operator and second
  approver IDs, a cleared legal-hold/retention/dependency decision, and a
  request/workspace-bound confirmation string. It never reads or writes raw
  payloads and remains disabled unless an explicit release policy enables it.
- [x] Added unit coverage for disabled-by-default behavior, confirmation
  binding, legal-hold blocking, bounded completion, resume cursors, aborts, and
  missing audit adapters.
- [ ] Production destructive execution remains intentionally gated: the
  reviewed Supabase transaction/RPC adapter, legal/privacy approval, recovery
  rehearsal, and release-owner acceptance are external dependencies. The
  existing user-facing deletion control therefore remains review-only.

## 2026-10-29 — bounded catalog predecessor lineage

- [x] The analytics read model now joins each page's `previous_snapshot_id`
  against the same workspace and returns only bounded predecessor metadata:
  hash-only version, timestamp, kind, item counts, completeness, truncation,
  and privacy-safe diff fields. Missing predecessors are disclosed as
  `not_in_window`; no raw catalog names, URIs, payloads, or cross-workspace
  rows are returned.
- [x] The v2 catalogs route projects the predecessor object through the same
  hash/count allowlist. Route integration, catalog-snapshot, and tenant
  isolation tests pass.
- [ ] The matrix remains Partial for cross-transport durability and
  authenticated customer-endpoint UAT; this milestone does not claim complete
  MCP pagination interoperability.

## 2026-10-29 — opaque workspace-bound catalog-history cursors

- [x] Replaced the catalog-history API's raw timestamp continuation value with
  a versioned base64url token containing only a short one-way workspace binding
  and the bounded observation timestamp. The API decodes the token only for the
  authenticated workspace, so a token copied between workspaces is ignored and
  cannot alter another tenant's query.
- [x] Added focused round-trip, malformed-input, timestamp-validation, and
  cross-workspace replay tests, then reran the catalogs route and tenant
  isolation suites. All focused checks passed.
- [ ] This closes the cursor privacy/opaque-token engineering gap but does not
  close the broader partial pagination row: durable cross-transport snapshot
  joins and authenticated customer-endpoint UAT remain external/readiness
  gates.

## 2026-10-28 — current evidence reconciliation

- [x] PR `#645` merged as `b8075cc186009e28e9baa4287920ad877471af18`, updating
  the acceptance matrix, external-gate register, release record, and this
  ledger so current source (`main` at `HEAD`) cannot be confused with the deployed
  application (`7763e05f`).
- [x] Hosted TrackMCP CI `40739164434` passed all web/JavaScript, Go, and .NET
  lanes. The docs-only merge did not trigger a new application deployment;
  the live runtime remains the verified App Runner release `7763e05f`.
- [x] The live origin was rechecked at `/`, `/docs`, and `/api/health`; all
  returned HTTP 200 and `/api/health` reported `7763e05f`.
- [ ] External release gates remain open: owner GO/NO-GO, Supabase recovery
  posture, privacy/synthetic-data acceptance, and credentialed customer
  endpoint/key-lifecycle UAT.

## 2026-10-28 — canonical modern protocol metadata deployed

- [x] PR `#641` merged as `7763e05f`, adding the final MCP 2026-07-28
  `io.modelcontextprotocol/protocolVersion` value to every modern SDK and
  browser-tester request `_meta` envelope while preserving bounded client
  identity, capabilities, task, and subscription metadata.
- [x] Hosted TrackMCP CI `40729507069` passed all web/JavaScript, Go, and .NET
  lanes. The local release gate passed 148 suites, lint passed, and the
  production build generated 178 routes.
- [x] App Runner deployment `40729507033` succeeded on rerun attempt 2 after
  a transient first smoke warm-up 502. The final deployment release gate,
  image binding, rollout, read-only smoke, immutable identity, and runtime
  safety checks passed. Authenticated production smoke `40732381275` also
  passed. Live `/api/health` reports immutable runtime SHA
  `7763e05f9e62c9f3349ba20596c208d81cca08c9`; `/` and `/docs` return HTTP
  200.
- [ ] This closes the protocol-version metadata alignment only. Modern
  customer-endpoint interoperability, reconnect/replay, OAuth exchange,
  OTLP/gRPC, privacy acceptance, backup/PITR, and release-owner gates remain
  explicitly open.

## 2026-10-28 — final handoff and Founder OS PDF reconciliation

- [x] Re-read the 134-page `/Users/krishna/Downloads/Founder OS.pdf` using the
  PDF review workflow and compared its business-facing tab model with the
  current source. The six questions are represented: who is using it, what
  they are doing, what they are looking up/asking for, the journey, whether it
  worked, and what is broken.
- [x] Confirmed the current information architecture in source: Overview,
  The journey, What they're doing, Did it work, and What's broken are primary;
  Resources & prompts, Who's using it, Evidence, and Setup are grouped under
  More. This is an intentional navigation grouping, not an absent feature.
- [x] Confirmed `main` and `origin/main` are identical at `HEAD`, with no
  tracked uncommitted changes. The only untracked paths are the intentional
  `docs/codex-handoff/` and `tmp/` working directories.
- [x] Rechecked the direct App Runner health endpoint. It returns `status: ok`
  and immutable runtime SHA `7763e05f9e62c9f3349ba20596c208d81cca08c9`.
- [x] Saved the handoff at this source SHA. The next session should begin from
  this ledger entry and must not infer that external acceptance gates are
  closed merely because the engineering release is published and healthy.
- [ ] The release decision remains HOLD until the explicit external gates in
  the snapshot are accepted or run: release-owner GO/NO-GO, backup/PITR
  posture, privacy lifecycle acceptance, credentialed customer endpoint and
  key-lifecycle UAT, and any package publication promises for Go/.NET.

## 2026-10-28 — OAuth metadata boundary evidence published

- [x] PR `#632` merged the bounded OAuth metadata probe correction and local
  fixture coverage. The probe now distinguishes `not_advertised` (all
  candidates explicitly return 404/405) from `unavailable` (timeouts or other
  non-success responses), and the fixtures cover absent metadata, unsafe
  redirects, and oversized responses.
- [x] Hosted TrackMCP CI `40706968504` passed the full 148-suite release gate,
  lint, production build, and cross-language package consumers. This is a
  UAT/engineering-evidence release only; no App Runner image was rebuilt.
- [ ] Full OAuth interoperability remains external and is not inferred from
  this metadata-only evidence.

## 2026-10-28 — current-source authenticated read-model smoke reverified

- [x] Read-only authenticated production smoke `40710093943` checked out the
  immutable current source `d8b806d2c5ea4cf813079b55ac22c1d28ae8fc74` and
  passed all 37 bounded checks across both workspace scopes: key status,
  conflicting-workspace isolation, every Founder OS v2 read model, legacy
  analytics/tool-quality/traces reads, API-key Action Queue denial, and revoked
  key rejection. The redacted artifact is retained by GitHub Actions.
- [ ] The guarded live transport smoke `40709815397` skipped because
  `TRACKMCP_TRANSPORT_SMOKE_KEY` is not configured. The disposable device-flow
  smoke `40709954314` likewise skipped because its cookie/workspace secrets are
  not configured. These are explicit credential-gated evidence boundaries; no
  secret values were printed or inferred.
The same-origin docs, auth, blog CTA fixes, regression guard, and hosted-runner verification gate are deployed and runtime-verified. Cloudflare permits browser-compatible requests, while its managed bot rule still returns HTML 403 to the default scripted user-agent; SDK delivery must use the compatible request boundary and retain a real authenticated UAT check.
Latest freshness evidence: health workflow `40629348992` inspected the newly
deployed scheduler's bounded worker-summary metrics. The current window has
**3/3 complete AWS worker samples**, **6/6 invocations**, and **4/4 CloudWatch
EMF successes**, with zero parse failures, failed jobs, retryable jobs, or
errors and maximum queue lag within the 15-minute budget. The report is
**healthy** and the AWS worker-freshness gate is proven; customer-owned endpoint
and other external acceptance gates remain separate decisions.

## 2026-10-28 — customer-endpoint OAuth metadata probe added

- [x] The manual endpoint UAT now performs a bounded, unauthenticated probe of
  the endpoint's RFC 9728 protected-resource metadata candidates. Reports retain
  only whether metadata was observed, whether its resource matched the target,
  and bounded counts of authorization servers/scopes; metadata URLs and values
  are never persisted.
- [x] The probe refuses redirects, caps the response at 32 KiB, never follows
  authorization-server URLs, and never performs registration, token exchange,
  refresh, consent, or revocation. Local Streamable HTTP and SSE fixtures cover
  matching metadata and the `not_advertised` boundary remains safe for servers
  without OAuth metadata.
- [ ] Full OAuth interoperability remains external: reviewed client/PKCE and
  consent policy, token exchange and revocation, tenant binding, and
  credentialed customer-endpoint acceptance are not inferred from metadata.

## 2026-10-28 — customer-endpoint UAT SSE fixture added

- [x] The release-gate integration suite now runs both official client
  transports against explicit loopback fixtures: Streamable HTTP and the
  deprecated-but-supported SSE client transport. The SSE fixture exercises the
  endpoint event handshake, bearer authorization on the SSE and message POST
  paths, initialize plus all four bounded catalog-discovery calls, and the
  metadata-only adapter flush to a separately authenticated ingest endpoint.
- [x] The SSE report assertions prove zero queued events, zero delivery errors,
  no credential/path leakage, and clean fixture shutdown. This strengthens the
  engineering evidence for the manual UAT path without claiming interoperability
  with any particular customer endpoint.
- [ ] Customer-owned endpoint execution, transport-owned reconnect/replay,
  OAuth/token exchange, and release-owner acceptance remain external gates.

## 2026-10-28 — deployment workflow dependency fix published

- [x] PR `#626` merged the customer-endpoint UAT fixture and release-gate
  dependency contract. The hosted web lane passed after installing the nested
  TypeScript SDK dependencies used by the official-client integration fixture.
- [x] PR `#627` merged the matching dependency install into the App Runner
  deployment preflight. Main CI `40695079991` passed; App Runner deployment
  `40695080113` rolled out source `8e3b61836432e1b045b539857fb8639d9d464c3f`
  with image digest
  `sha256:bb8c89a7a3794b83c129681310e423e007c9096cba9f4398cf84ebf3392d8cb0`.
  The deployment's release gate, read-only production smoke, running-release
  identity, and runtime-safety audit all passed, and `/api/health` reports the
  same immutable SHA.
- [ ] This closes publication and runtime verification for the engineering
  release only. Customer-owned endpoint UAT, OAuth/token exchange,
  reconnect/replay, backup/PITR, privacy acceptance, and release-owner GO/NO-GO
  remain open and are intentionally not inferred from green CI.

## 2026-10-28 — customer-owned endpoint UAT harness prepared

- [x] Added the manual-only `.github/workflows/customer-endpoint-uat.yml`
  path and `scripts/customer-endpoint-uat.mjs`. The runner uses the official
  Streamable HTTP or SSE client, requests one reviewed protocol version, and
  performs initialize plus `tools/list`, `resources/list`, and `prompts/list`
  discovery without invoking tools or OAuth flows.
- [x] The endpoint and ingest origins are HTTPS- and redirect-bounded; private
  targets require an explicit fixture override; credentials are supplied only
  through environment/secrets and never appear in the redacted mode-`0600`
  report. Adapter diagnostics must drain with zero privacy, hook, drop, or
  delivery errors.
- [ ] This is an evidence path, not customer-owned evidence. The credentialed
  endpoint run, transport-owned reconnect/replay behavior, OAuth exchange, and
  release-owner acceptance remain open gates.

## 2026-10-28 — customer-owned endpoint UAT harness release published

- [x] PR `#624` merged to `main` as `dde5e94d`. Main CI `40689262784` passed
  147 suites across the web/JavaScript, Go, and .NET lanes.
- [x] App Runner deployment `40689262786` rolled out the immutable source with
  image digest
  `sha256:75817e7405a72ad6a4ac5653543ce177acf9d1d993837ca684f4bdf8c21ce5a1`.
  Read-only production smoke, immutable release identity, and runtime-safety
  checks passed; authenticated production smoke `40690377977` also passed.
- [ ] The endpoint harness remains an evidence path, not customer-owned
  evidence. No customer endpoint, reconnect/replay behavior, OAuth exchange,
  or release-owner GO/NO-GO gate is claimed closed by this deployment.

## 2026-10-28 — OTEL edge-copy release published

- [x] PR `#622` merged to `main` as `66be5ff4`. Dashboard Setup, API docs,
  and the OpenTelemetry guide now distinguish current edge-compatible SDK
  delivery from HTML/Cloudflare 403 responses for default automated
  server-to-server user agents; rejected telemetry is not presented as a span.
- [x] App Runner deployment `40672911685` rolled out the immutable source with
  image digest `sha256:cf96c0ce1a0c351f40da3aee7ec4e59eb7841d52ea4d95e22cf0e8304ec42a6a`.
  Hosted CI `40672911351` and authenticated production smoke `40673960981`
  passed. The live origin reported the same immutable SHA.
- [ ] Broad customer-owned collector reachability through the public edge still
  requires accepted edge policy and credentialed UAT; this release does not
  close that external gate or release-owner GO/NO-GO.

## 2026-10-28 — guarded alert-scheduler deployment published

- [x] PR `#620` merged to `main` as `8130f517`. The reviewed alert-scheduler
  deployment workflow is manual-only and disabled-first; it derives the
  App Runner evaluator boundary, accepts only a non-sensitive Secrets Manager
  ARN reference, and retains metadata-only smoke/evidence artifacts.
- [x] App Runner deployment `40669192809` rolled out immutable source
  `8130f517b411a7859801b0472aae1c9e955d210b` with image digest
  `sha256:429208e0d65cd84e23909aabad592c7639f3b929848b0d0d239a127ee53368fd`.
  Release gate, image verification, rollout, read-only production smoke,
  immutable identity, and runtime-safety checks all passed. Main CI
  `40669192861` also passed.
- [x] The alert evaluator schedule remains disabled by default. No production
  alert write path is claimed as enabled; a dedicated worker-token ARN,
  canary workspace/destination, and accepted delivery evidence remain the
  explicit external enablement boundary.

## 2026-10-28 — AWS scheduler worker-freshness metrics (candidate `0d03e687`)

- [x] The EventBridge refresh Lambda now consumes only the bounded JSON summary
  returned by each successful App Runner batch, clamps the body to 16 KiB and
  numeric fields to reviewed limits, and emits metadata-only CloudWatch EMF
  metrics for processed/succeeded/retryable/failed counts, parse completeness,
  and maximum queue lag. It never logs response content, owners, errors, URLs,
  worker tokens, or payloads.
- [x] The health workflow reads those metrics through `cloudwatch:GetMetricData`
  and exposes a separate `worker_freshness_gate`. Three complete AWS samples
  with zero failed/retryable jobs and queue lag within the 15-minute budget can
  prove production scheduler freshness without substituting GitHub recovery
  runs for scheduler evidence.
- [x] Focused scheduler/health contracts pass; the full local release gate
  passes **145 suites**, lint/build pass, and the workflow YAML parses.
- [x] The candidate is now production evidence: the scheduler deployment
  workflow rolled out the Lambda, the health workflow observed three complete
  AWS worker-summary samples, and artifact `40629348992` recorded the healthy
  result. The active AWS worker-freshness gate is proven.

## 2026-10-28 — scheduler deployment trust-boundary correction (candidate `7ae6f23c`)

- [x] The automatic scheduler deployment trigger is now restricted to pushes on
  `main`, matching the existing `GitHubActionsDeployRole` trust policy. Feature
  branch pushes continue to run the full CI gate but cannot trigger a production
  AWS assume-role attempt.
- [x] The prior feature-branch run `40627066551` was inspected and failed only
  at `sts:AssumeRoleWithWebIdentity`; no build, CloudFormation, Lambda, or
  runtime state was changed by that run. IAM trust was not broadened.
- [x] After PR `612` merged, main-branch scheduler deployment `40628036770`
  succeeded with the schedule disabled, followed by the reviewed smoke,
  enablement, and evidence sequence. This change removes a false branch
  failure; the resulting production proof is recorded in the rollout section.

## 2026-10-28 — scheduler rollout, authenticated smoke, and schedule enablement

- [x] PR `612` merged to main as `20702c9`. Main TrackMCP CI and App Runner
  deployment were started from that immutable merge; the main scheduler deploy
  `40628036770` passed OIDC, SAM build, CloudFormation update, and metadata-only
  evidence upload with the schedule disabled.
- [x] A single controlled smoke run `40628409832` updated the same stack and
  passed the authenticated Lambda invocation with `status_code=200`, DLQ depth
  `0`, and no payload/log contents retained in the artifact.
- [x] The reviewed enablement run `40628646879` completed successfully with
  `EnableSchedule=true`; the production schedule ARN and function identity are
  present in the redacted artifact. The five-minute schedule is now collecting
  the worker-summary EMF metrics required by the freshness gate.
- [x] Freshness is now proven by health artifact `40629348992`: AWS worker
  freshness is `3/3` complete samples, scheduler cadence is `6/6` invocations,
  end-to-end EMF success is `4/4`, and worker parse/failed/retryable counts are
  all zero within the 15-minute budget. The earlier duplicate-dispatch race
  (`40628227307` failed while the stack was already updating;
  `40628221132` was cancelled) is retained as operational evidence and did not
  change the deployed state.
- [x] Health artifact `40629215427` was the intermediate observation: it proved
  AWS scheduler cadence at `5/5` and end-to-end EMF success at `3/3`, with
  `2/3` complete worker-summary samples and zero parse, failed, or retryable
  jobs. The follow-up artifact above closes the final sample requirement.

## 2026-10-28 — package-test timeout hardening

- [x] Hosted TrackMCP CI `40590525044` completed successfully for the current
  source after the docs/runtime reconciliation (`cf3d1588`). The local release gate also
  passed all **144 suites**.
- [x] Package-level TypeScript, packed-consumer, CLI, and Python checks now run
  under explicit `timeout` bounds with a short TERM-to-KILL grace period. A
  leaked transport, child process, or fixture can no longer leave the hosted
  release gate indeterminate until the job timeout.
- [x] The workflow contract test asserts each bound. This is an operability
  improvement only; it does not close the worker-freshness, backup/PITR,
  privacy-acceptance, credentialed-UAT, or release-owner HOLD gates below.
- [x] Follow-up `4af1711c` applies the same bounded process rule to SDK
  dependency installation, builds, audits, and Python artifact validation so
  registry or compiler stalls fail with actionable evidence as well.

The checkpoint entries below are a historical audit archive. They preserve the
evidence trail from before the active scheduler register was closed; they do
not override the current register below.

## 2026-10-28 — fresh worker-health evidence remains a freshness HOLD (historical)

- [x] Health workflow `40591189579` completed successfully against the current
  source and produced a parseable report with eight retained redacted samples.
  AWS scheduler cadence remains proven at **4/4 invocations** and **4/4
  end-to-end successes** with zero AWS errors.
- [x] The report still records **0/3 scheduled GitHub-worker samples** and a
  maximum queue lag of `40,050,587 ms` (about 11.1 hours). The overall state is
  therefore `warning` with `worker_failures_observed`,
  `worker_execution_incomplete`, and `freshness_budget_exceeded` reasons.
- [ ] This is not a code-release failure and is not safe to waive: the worker
  freshness gate remains HOLD until three fresh scheduled samples drain within
  the 15-minute budget without incomplete execution evidence.

## 2026-10-28 — refresh queue fingerprint explosion isolated and coalescing fix prepared

- [x] Read-only production inspection found **12,350 queued jobs** for one
  workspace, but only **196 distinct ingest-window/kind combinations**. The
  remaining rows are repeated SHA-256 fingerprint jobs for later batches in the
  same 15-minute window; they repeatedly rescan the same bounded source rows
  and overwhelm the proven four-slice worker capacity.
- [x] A bounded worker dispatch (`40591931974`) processed 40/40 jobs with zero
  retryable, failed, or running rows, but the queue still grew during the run.
  This confirms a throughput/queue-shape problem rather than a transport or
  lease failure.
- [x] Mainline now includes migration `20261028000001_coalesce_refresh_jobs`
  and a guarded enqueue path. It uses one job per workspace/window/kind,
  increments a request revision for late batches, preserves active leases, and
  requeues a window after the active lease completes. Deployments without the
  migration retain the fingerprinted fallback and therefore do not silently
  lose late-ingest projections.
- [ ] The migration is not yet applied to production, and the existing
  fingerprinted backlog has not been rewritten or cancelled. Freshness remains
  HOLD until the reviewed migration is applied, a read-only postflight confirms
  the coalescing columns/RPC, and a fresh worker-health window proves the queue
  drains within budget.

## 2026-10-28 — coalescing migration applied and legacy backlog reduced

- [x] App Runner rollout `40592783145` deployed immutable source `f4c2b9be`.
  The hosted release gate, ECR image build/push, App Runner rollout, read-only
  production smoke, immutable release identity, runtime-safety audit, and all
  redacted evidence uploads completed successfully. TrackMCP CI `40592783084`
  also passed.
- [x] In the authenticated production SQL editor, migration
  `20261028000001_coalesce_refresh_jobs` was applied. A read-only postflight
  returned `coalescing_columns=2`, `refresh_rpc_count=3`, and zero running,
  retryable, or failed jobs. The migration is additive and does not delete
  telemetry or derived rows.
- [x] A bounded, reviewed coalescer was installed and executed for the legacy
  queue. It preserved 196 canonical ingest-window jobs and marked 12,490
  redundant fingerprinted queue rows `cancelled` with
  `last_error_code=coalesced_legacy`; no telemetry rows were deleted. The
  follow-up postflight reports `queued_jobs=196`, `retryable_jobs=0`,
  `legacy_pending_jobs=0`.
- [ ] This is an operational backlog reduction, not a sustained freshness pass.
  Run the worker against the 196 canonical jobs, then retain three fresh
  scheduled health samples within the 15-minute budget before changing the
  active freshness gate from HOLD.

## 2026-10-28 — post-coalescing worker evidence

- [x] Worker dispatch `40594876889` ran the deployed bounded four-slice profile
  against the canonical queue and returned parseable evidence: `40/40`
  processed/succeeded, `0` retryable, `0` failed, `0` timed out, and
  `max_queue_lag_ms=322350` (about 5.4 minutes), inside the 15-minute budget.
- [x] The subsequent authenticated production postflight reports `36` queued,
  `0` running, `0` retryable, `0` failed, `12,490` coalesced legacy rows, and
  `oldest_queued_lag_ms=381005` (about 6.4 minutes). The remaining rows are
  canonical windows and are within the target at this observation.
- [ ] This is one manual recovery sample, not the required three scheduled
  samples. The freshness gate remains HOLD until the scheduled health workflow
  records three fresh, parseable worker samples within the budget.

## 2026-10-28 — health monitor sees the first fresh scheduled sample

- [x] Health workflow `40595457284` now sees the scheduled worker sample
  `40594595849` as `within_budget` (`40` processed, zero failed/retryable,
  `max_queue_lag_ms=191972`) and the manual post-coalescing run as another
  within-budget sample (`40594876889`, `max_queue_lag_ms=322350`). The AWS
  cadence gates remain proven at `4/4` invocations and `4/4` scheduled
  successes, with zero AWS errors.
- [x] The worker evidence is now parseable with no incomplete runs, but the
  health report still classifies overall state as `warning` because only
  `1/3` scheduled samples is in the current window and two historical stale
  samples remain in the evaluation set.
- [ ] Freshness remains HOLD until the monitor records three current scheduled
  samples inside the budget; this is the evidence rule, not a code failure.

## 2026-10-28 — bounded recovery restores healthy current-window evidence

- [x] Recovery worker run `40601163319` completed successfully against the
  canonical queue with `4` processed jobs, zero failed/retryable jobs, zero
  timeouts, zero unparseable batches, and `max_queue_lag_ms=137611` (about
  2.3 minutes).
- [x] Health workflow `40601204628` completed successfully and reports
  `state=healthy`, with three parseable current-window samples, no freshness
  budget breach, no worker failure/incomplete-execution reason, and AWS
  scheduler evidence of `4/4` invocations plus `4/4` end-to-end successes.
- [ ] The stricter scheduled-worker cadence register remains **HOLD** at
  `1/3` scheduled samples. The healthy current-window result does not waive
  the requirement for three fresh scheduled samples; it proves that the
  recovered queue and worker are currently within budget.

## 2026-10-28 — authenticated transport smoke and production read-back

- [x] A disposable, uniquely scoped production workspace/key was created for
  the guarded transport smoke and was not revoked. The raw key is not recorded
  in the repository or evidence.
- [x] The direct App Runner smoke passed both official transports: Streamable
  HTTP (`initialize`, `tools/list`, `tools/call`) and SSE (`initialize`,
  `tools/call`). Both checks reported zero dropped events, hook/privacy errors,
  queued events/bytes, and delivery errors.
- [x] Service-role read-back found `15` persisted, workspace-scoped
  observations across the two transport labels. The redacted report contains
  no key, event ID, request/response body, session ID, or customer payload.
- [ ] This is authenticated adapter-to-ingest evidence using local MCP
  fixtures. Customer-owned remote endpoint interoperability,
  transport-owned reconnect/replay, durable subscriptions, and OAuth token
  exchange remain separate external/protocol gates.
- [x] Hosted TrackMCP CI `40602213797` passed the reviewed evidence update
  across web/JavaScript, Go, and .NET. This confirms source parity and does not
  expand the production smoke's bounded claims.

End of historical checkpoint archive.

## Active external-gate register (current — 2026-10-29 refresh evaluation)

| Gate | Current evidence | State | Required closure evidence |
| --- | --- | --- | --- |
| Worker freshness | Health artifact `12905900486` from run `40891096616`: healthy bounded window with 4 AWS invocations, 0 errors, 4 end-to-end successes, 4 complete worker samples, 0 failed/retryable/parse-failure samples, and `867340 ms` maximum AWS worker lag | **PROVEN / monitor** | Continue scheduled monitoring; reopen only if a later bounded window exceeds the `900000 ms` budget or records worker/scheduler failures |
| Backup/PITR | Supabase Free Plan has no scheduled backups or PITR | **HOLD / owner decision** | Accepted documented limitation with named recovery owner/runbook, or plan upgrade plus tested restore rehearsal |
| Privacy acceptance | Engineering export/deletion contracts pass; production acceptance is not recorded | **HOLD / owner decision** | Signed production privacy review and retention/deletion acceptance |
| Credentialed lifecycle/UAT | Live read-only authenticated smoke `40893382834` passed `37/37` tenant/privacy checks; direct-origin first-ingest smoke `40894964464` and SDK-shaped public-edge smoke `40896249223` passed bounded acceptance/read-back; disposable production UAT verified key creation, rotation, old-key rejection, replacement acceptance, revocation, and post-revocation rejection on 2026-10-28 | **PARTIALLY PROVEN / customer UAT remains** | Customer-owned endpoint/protocol UAT artifact and explicit acceptance of reconnect/replay, durable-subscription, OAuth token-exchange, privacy, backup/PITR, and release-owner boundaries |
| Release-owner acceptance | Source, CI, deployment, package publication, and local release gates are green | **HOLD / owner decision** | Explicit approval referencing this register and the current deployed source |

The detailed historical table below is retained for audit continuity and is not
the current decision surface.

## Historical external-gate register (superseded by the 2026-10-29 refresh evaluation above)

| Gate | Current evidence | State | Required closure evidence |
| --- | --- | --- | --- |
| Worker freshness | Latest health artifact `12870578168` from run `40812789576`: AWS cadence is proven (4 invocations, 0 errors, 4 end-to-end successes), but the evaluation is **warning** because one scheduled row is stale/retryable and the AWS worker max queue lag is `977319 ms`, above the `900000 ms` pilot budget | **HOLD / warning** | Obtain a fresh bounded evaluation window with at least 3 complete scheduled samples, zero retryable/failed rows, and maximum queue lag within 900000 ms; do not substitute the older PASS artifact `40629348992` |
| Backup/PITR | Supabase Free Plan has no scheduled backups or PITR; inspection recorded in the backup evidence entries below | **HOLD / owner decision** | Accepted documented limitation with named recovery owner/runbook, or plan upgrade plus tested restore rehearsal |
| Privacy acceptance | Engineering privacy/export/deletion contracts pass; production acceptance evidence is not recorded | **HOLD / owner decision** | Signed production privacy review and retention/deletion acceptance |
| Credentialed lifecycle/UAT | Read-only tenant/auth smoke, direct-origin first-ingest UAT `40598515473`, terminal device activation plus first-event UAT, authenticated Streamable HTTP/SSE adapter-to-ingest smoke with 15 persisted observations, disposable production key rotation/revocation UAT, and the fresh 11-check disposable device-flow UAT covering canonical ingest plus OTLP/HTTP JSON and protobuf are verified; customer-owned endpoint/protocol UAT remains unexecuted | **HOLD / credentialed** | Customer-owned endpoint/protocol UAT artifact, plus explicit acceptance of the unsupported reconnect/replay, durable-subscription, and OAuth boundaries |
| Hosted deployment verification | App Runner deployment `40669192809` deployed immutable source `8130f517b411a7859801b0472aae1c9e955d210b` with image digest `sha256:429208e0d65cd84e23909aabad592c7639f3b929848b0d0d239a127ee53368fd`; release gate, read-only production smoke, immutable identity, and runtime-safety checks passed. Main CI `40669192861` passed all hosted lanes | **PASS** | Re-run the same guarded workflow for the next runtime-changing commit |
| Release-owner acceptance | Source, CI, deployment, package publication, and local release gates are green | **HOLD / owner decision** | Explicit approval referencing this register and the current deployed source |

This register is the active decision surface. Historical entries below remain
evidence and are not current approval.

## 2026-10-28 — refresh timeout evidence correction

- [x] Recovery worker run `40584021521` completed its bounded job but its
  redacted artifact contained `timed_out: true` and 10 unparseable batch
  responses. The previous workflow metadata would have labeled zero observed
  lag as `no_backlog_observed`.
- [x] Mainline `2c3763b8` now preserves timeout/unparseable fields, labels the
  artifact freshness `unknown` with a warning, and exposes
  `worker_execution_incomplete` in the health report. It cannot claim an empty
  or healthy queue when the worker did not return parseable evidence.
- [x] Focused health/workflow contracts passed, the full **144-suite** release
  gate passed in hosted CI `40584418097`, and corrected health run
  `40584912071` passed with the expected warning state.
- [ ] The scheduled freshness gate remains open: the corrected report still has
  0/3 scheduled samples and the recovery artifact is incomplete. This is an
  operational worker/queue issue, not a reason to weaken the evidence contract.

## 2026-10-28 — recovery fan-out bounded to the proven scheduler slice

- [x] Root cause isolated: the GitHub recovery workflow still issued ten
  concurrent `max_jobs:100` requests even after the production AWS scheduler
  had been reduced to one resumable `max_jobs:10` slice. That stale profile
  explains the all-timeout recovery artifact without requiring a database or
  protocol change.
- [x] Mainline `f37288bf` changes the recovery workflow to four concurrent
  `max_jobs:10` requests, preserving lease fencing and the existing redacted
  timeout/unparseable evidence. Route, workflow, and release-gate contracts
  pass locally; the first fresh run also exposed and fixed a workflow-only
  `jq` variable-binding defect in mainline `b92e002f`'s follow-up.
- [x] Mainline `c2b122f4` fixes the `jq` expression to read the redacted
  summary's own timeout field. Recovery run `40586415068` passed with four
  parseable batches, 40/40 successes, and zero timeout/unparseable evidence.
- [ ] Freshness remains open because that recovery artifact reports
  `max_queue_lag_ms:39048679`, above the 15-minute pilot budget. Hosted CI and
  the next health report must retain this as stale evidence, not relabel it as
  healthy.

## 2026-10-28 — AWS scheduler capacity rollout

- [x] Scheduler source `d1bbf498` passed the local 144-suite release gate and
  hosted CI `40586991507`. The automatic disabled-first scheduler deployment
  `40586991487` completed successfully, then the protected enablement/evidence
  workflow `40587311920` re-enabled the existing five-minute EventBridge
  schedule.
- [x] Enablement evidence reports four invocation datapoints with zero AWS
  Lambda errors and retains only status/stream metadata. The evidence window
  was captured immediately before the first post-enable tick, so it is not
  counted as proof that the new four-way fan-out has sustained cadence.
- [ ] Collect three post-rollout scheduled-success samples and a fresh queue
  lag result before changing the worker freshness gate from HOLD. The current
  scheduler is active, but the available health report still contains the
  earlier stale backlog and pre-rollout failure history.

## 2026-10-28 — per-run health evidence consistency

- [x] Health report `40589534006` correctly keeps the aggregate state at
  `warning` with AWS cadence proven (4 invocations, 4 successes, zero errors)
  and freshness stale. The report still includes the earlier incomplete
  recovery artifact and the 39,048,679 ms maximum queue lag; no GO claim is
  made.
- [x] Mainline `f39ea20e` normalizes every run row from its bounded timeout,
  workflow-failure, and unparseable-batch flags. A historical artifact can no
  longer display `no_backlog_observed` or `none` when its response was
  incomplete. Focused health tests and the full local 144-suite release gate
  pass.
- [ ] Do not treat this source correction as freshness closure until a fresh
  recovery artifact returns parseable bounded results and the scheduled AWS
  cadence continues to meet the 15-minute pilot budget.

## 2026-10-28 — evidence reconciliation CI

- [x] The follow-up docs and release-record reconciliation commit `14b0e31f`
  passed hosted TrackMCP CI run `40585153203`, including the 144-suite web
  gate, lint, build, SDK/package consumers, Go, and .NET checks.
- [x] No App Runner rollout was triggered by this evidence-only change; the
  application runtime remains the verified immutable `dd443a8c` release.

## 2026-10-28 — post-reconciliation hosted CI verification

- [x] Hosted TrackMCP CI run `40583144698` completed successfully for
  immutable source `1c431b59798ef030a9bf790d3e571ca5f8b548c0`.
- [x] The run passed the full web release gate, lint, production build,
  TypeScript/CLI/Python package and packed-consumer checks, Go tests/vet/smoke,
  and .NET build/pack/smoke. This is source/build evidence; the deployed
  application remains the separately verified immutable `dd443a8c` runtime.

## 2026-10-28 — full release-gate revalidation

- [x] Re-ran `npm run test:release-gate` from the reviewed web workspace after
  the deployed-release reconciliation. The gate passed all **144 suites**.
- [x] The pass includes the dashboard's six-tab wiring and data-trust
  contracts, clickable documentation navigation, setup/OTel/transport CTAs,
  SDK packed-consumer tests for TypeScript/CLI/Python, Go/.NET hosted smoke
  contracts, OTLP JSON/protobuf, MCP protocol fixtures, tenant isolation,
  privacy/export/deletion boundaries, worker health, and release hygiene.
- [x] No source or generated files were changed by the gate. This is local
  engineering evidence and does not close production scheduler freshness,
  backup/PITR posture, credentialed customer-owned transport UAT, or the
  release-owner GO/NO-GO decision above.

## 2026-10-28 — documentation same-origin fallback correction

- [x] Removed the remaining copy-paste quickstart URLs that forced customers
  to the Cloudflare-fronted `app.trackmcp.com` host. The public Docs and
  TypeScript guide now direct users to `/signup` and `/dashboard` on the
  documentation's current origin, while preserving the setup instructions.
- [x] Added a sitewide regression contract that scans documentation code
  snippets as well as authored anchors, so a blocked first-party hostname
  cannot return through a copy-paste example unnoticed.
- [x] Focused CTA/docs navigation checks and lint pass; the full release gate
  then passed all **144 suites**. This is a source/docs correction and does
  not claim that the external Cloudflare edge policy itself is fixed.

## 2026-10-28 — hosted deployment recovery and verification

- [x] Stale workflow `40577463077` accepted cancellation through both the
  authenticated GitHub UI and API and completed as cancelled. It had already
  pushed the candidate image and started App Runner, so no success was inferred
  from the partial run.
- [x] One controlled replacement workflow, `40581600172`, completed successfully
  for immutable source `dd443a8cd4ebb7a4312d48690cad2f19bbd296d5`. The hosted
  release gate, image build/push, App Runner rollout, read-only production
  smoke, release-identity verification, and runtime-safety audit all passed.
- [x] The chained authenticated production-smoke workflow `40582650751`
  completed successfully for the same immutable release with no failed or
  cancelled steps.
- [x] Independent direct-origin probes confirmed `/api/health` reports
  `status=ok` and the exact deployed SHA; `/`, `/docs`,
  `/docs/opentelemetry`, and `/dashboard?view=setup` return HTTP 200. The OTLP
  receiver correctly returns HTTP 400 JSON for an empty `resourceSpans` batch.
- [ ] Public `trackmcp.com` and `app.trackmcp.com` scripted probes still receive
  Cloudflare HTTP 403 HTML. That edge policy remains separate from the now-green
  GitHub/App Runner deployment path and must not be represented as successful
  public OTLP ingestion.

## 2026-10-28 — same-origin documentation CTA fix

- [x] Live probes showed `app.trackmcp.com` currently returns the Cloudflare
  block page for unauthenticated requests. Documentation Setup, dashboard, and
  trace-explorer links now use same-origin paths (`/dashboard` and
  `/dashboard?view=setup`) instead of sending users to that blocked hostname.
- [x] Documentation navigation, OTEL documentation, and API-boundary contracts
  pass (11/11 focused checks).
- [x] App Runner rollout `40581600172` and authenticated production smoke
  `40582650751` passed for immutable source `dd443a8c`; this source fix cannot
  repair the external Cloudflare edge rule itself.

## 2026-10-28 — public edge recheck

- [x] Fresh read-only probes at `2026-10-27T22:39:45Z` confirm the deployed
  App Runner origin is healthy: `GET /api/health` returns HTTP 200 with release
  SHA `7ab4eced`, `/docs` returns HTTP 200, and the OTLP endpoint returns the
  expected JSON validation response for an empty batch.
- [x] The same probes confirm `trackmcp.com` still returns Cloudflare HTTP 403
  HTML for `/api/health`, `/docs`, and `/api/v1/otel/v1/traces`. This remains
  a user-agent-specific bot-policy limitation; the application origin and
  source are not being represented as universally reachable from arbitrary
  scripts.

## 2026-10-28 — edge-compatible TypeScript SDK delivery

- [x] A browser-compatible user-agent probe reaches the public edge: `GET
  /api/health` returns HTTP 200 and an empty OTLP/HTTP batch returns the
  expected application HTTP 400 JSON response. The browser-facing website and
  OTLP route are therefore reachable through Cloudflare for compatible clients.
- [x] The TypeScript SDK ingest flush now sends the same bounded `Mozilla/5.0`
  user-agent already used by the Python SDK, preventing Node's default fetch
  identity from being rejected by the managed edge rule. A regression asserts
  the header and the SDK suite passes 105/105.
- [ ] The source fix is not yet a published package artifact. A coordinated
  package release and one authenticated, disposable TypeScript first-ingest
  run remain required before closing SDK edge interoperability.

## 2026-10-28 — cross-language edge-compatible SDK parity

- [x] Go and .NET SDK flush requests now send the same fixed, privacy-neutral
  `Mozilla/5.0` user-agent as the TypeScript and Python delivery paths. The
  Go smoke server and .NET capture harness assert the header so a future
  refactor cannot silently reintroduce the managed-edge rejection.
- [x] Go/.NET README guidance now documents the delivery boundary and states
  that the header contains no customer data. The source remains fail-open and
  does not change payloads, authentication, or privacy semantics.
- [ ] Go/.NET registry publication and authenticated customer-owned first-ingest
  evidence remain coordinated release-train gates; no package version was
  bumped for this source parity change.

## 2026-10-28 — hosted verification of cross-language parity

- [x] TrackMCP CI `40597985741` completed successfully for source `4ff6cb0c`.
  The web/JavaScript release gate, lint/build, Go test/vet/smoke, and .NET
  build/pack/smoke jobs all passed. This is source/build evidence; it does not
  claim registry publication or customer-owned authenticated ingest.

## 2026-10-28 — direct-origin first-ingest UAT

- [x] Guarded workflow `40598515473` ran the disposable first-ingest smoke
  against the trusted App Runner origin and passed. The redacted artifact
  records exactly one bounded metadata-only event accepted with HTTP 200 and a
  follow-up key-status response with `accepted_telemetry: true`.
- [x] The workflow keeps keys, event IDs, workspace IDs, response bodies, and
  authorization material out of the artifact. This closes direct-origin
  transport acceptance and the first-ingest milestone for this source line.
- [ ] It does not close key lifecycle mutation, CLI activation, customer-owned
  transport-observer UAT, or business-workflow completion.

## 2026-10-28 — guarded credentialed UAT recheck

- [x] Transport-observer workflow `40598518836` completed successfully but
  skipped its write-enabled step because the dedicated
  `TRACKMCP_TRANSPORT_SMOKE_KEY` repository secret is not configured.
- [x] Key-lifecycle workflow `40598792457` completed successfully with explicit
  write confirmation but safely skipped mutations because its dedicated
  disposable cookie, workspace, key-id, and key secrets are not configured.
- [ ] These are safe, truthful skips rather than failures or approvals. The
  credentialed lifecycle/transport gate remains HOLD until disposable secrets
  are supplied and their redacted evidence artifacts pass.

## 2026-10-28 — disposable production key lifecycle UAT passed

- [x] From the terminal, a uniquely named confirmed Supabase auth user was
  created and signed in using the same SSR cookie format used by the app. The
  account was used only for this disposable UAT; no credential, cookie, raw
  key, response body, user identifier, or workspace identifier was written to
  the repository or evidence ledger.
- [x] The deployed App Runner origin accepted workspace/key creation (`201`),
  workspace listing (`200`), active-key rotation (`201`), old-key rejection
  (`401`), replacement-key acceptance (`200`), replacement-key revocation
  (`200`), and replacement-key rejection after revocation (`401`). Both
  disposable keys are therefore revoked by the test sequence.
- [x] This closes the production key create/rotate/revoke UAT boundary for the
  current account routes. It does not close customer-owned remote endpoint
  interoperability, transport reconnect/replay, durable subscriptions, OAuth
  token exchange, worker freshness, privacy acceptance, backup/PITR, or final
  release-owner approval.

## 2026-10-28 — hosted verification of key lifecycle UAT evidence

- [x] Hosted TrackMCP CI `40602983172` completed successfully for `c2d9ef5c`.
  Web/JavaScript, Go, and .NET jobs all passed, including package consumers
  and the full **144-suite** release gate.
- [x] This verifies the ledger and lifecycle-harness contracts in the hosted
  environment. It does not expand the bounded production UAT claims or close
  the customer-owned endpoint, worker, backup/PITR, privacy, or owner gates.

## 2026-10-28 — disposable CLI activation and first-event UAT passed

- [x] A terminal-only UAT created a disposable confirmed Supabase user and a
  workspace without a connection key, started a production device session,
  approved it from the authenticated workspace session, polled the approved
  state, and redeemed it through the CLI device endpoint.
- [x] The returned key passed key-status (`200`), accepted one bounded
  metadata-only `tool_call` event (`200`, `accepted: 1`), and exposed the
  accepted-ingest milestone (`accepted_telemetry: true`). The key was then
  revoked (`200`) and rejected on reuse (`401`).
- [x] The first retry used the canonical `{ events: [...] }` envelope after
  the initial harness attempt correctly surfaced a `400` for an invalid
  envelope. No raw key, device code, cookie, event body, user identifier, or
  workspace identifier was persisted; the disposable test key ended revoked.
- [x] This closes the deployed CLI activation and first-event UAT boundary.
  Customer-owned MCP endpoint interoperability, transport reconnect/replay,
  durable subscriptions, OAuth token exchange, worker freshness, privacy,
  backup/PITR, and final release-owner acceptance remain open.
- [x] Added the reusable, manual workflow-gated
  `scripts/production-device-flow-smoke.mjs` harness with a redacted report,
  trusted-host/cookie/workspace bounds, explicit write confirmation, and
  uniquely named cleanup. A fresh deployed run passed all 9 checks and ended
  with zero active disposable keys; no evidence file was retained.
- [x] Hosted CI `40604462111` passed the new harness and the full cross-language
  gate. App Runner rollout `40604462107` reached `RUNNING`, but its immediate
  post-rollout smoke saw a transient 503 on `/` before the service warmed;
  the origin subsequently returned HTTP 200 and the immutable health response
  reported `88bac7cf`. The read-only smoke retry window is now bounded at eight
  attempts with capped backoff so this provider warm-up race is observable and
  retried without weakening write safety; a follow-up deployed run passed all
  36 read-only checks.
- [x] Immutable redeploy `40606435487` restored the direct App Runner origin
  after repeated upstream 503s; `/api/health`, `/`, and `/docs` now return
  HTTP 200 and the health response reports
  `b2ab68e6369f54105cf219b88fedc483e1590738`. A fresh disposable lifecycle
  run passed all 11 checks: start, approval, polling, redemption, key status,
  canonical first event, OTLP/HTTP JSON, OTLP/HTTP protobuf,
  accepted-telemetry milestone, scoped revocation, and post-revocation
  rejection. The test principal was disabled and no active disposable key
  remained; no report or credential was retained.

## 2026-10-28 — hosted verification of UAT ledger reconciliation

- [x] Hosted TrackMCP CI `40598873859` completed successfully for the
  reconciled source state. Web/JavaScript release checks, Go test/vet/smoke,
  and .NET build/pack/smoke all passed; the release gate remains at **144
  suites**.
- [x] This verifies the evidence/ledger reconciliation and source contracts;
  it does not convert the skipped credentialed workflows into UAT passes.

## 2026-10-28 — transport smoke now proves delivery, not only local execution

- [x] The guarded Streamable HTTP/SSE production smoke now captures bounded
  delivery diagnostics and fails unless both transport batches have zero
  delivery errors, zero dropped/privacy/hook errors, and an empty queue after
  flush. Its redacted report records only bounded counts.
- [x] Focused transport contracts, the full **144-suite** release gate, lint,
  the 178-route production build, and hosted CI `40599618793` all pass for
  source `d4c4096a`.
- [ ] The workflow still cannot run its write phase without the dedicated
  `TRACKMCP_TRANSPORT_SMOKE_KEY`; source correctness is verified, but
  customer-owned transport UAT remains a credentialed HOLD.

## 2026-10-28 — hosted verification of transport-smoke hardening

- [x] Hosted TrackMCP CI `40600092345` passed the web/JavaScript release gate,
  lint/build, Go test/vet/smoke, and .NET build/pack/smoke for the
  reconciled source state. The local gate remains **144 suites**.
- [x] This verifies the smoke harness and its delivery assertions; it does not
  turn the skipped customer-owned transport workflow into a production UAT
  pass.

## 2026-10-28 — hosted verification of ledger reconciliation

- [x] Hosted TrackMCP CI `40600448948` completed successfully for the
  documentation-reconciled state. The web/JavaScript, Go, and .NET jobs all
  passed; no runtime deployment was triggered by the ledger-only change.

## 2026-10-28 — documentation snippet fallback correction

- [x] Removed the remaining copy-paste `https://app.trackmcp.com` fallbacks from
  the public Docs and TypeScript pages. Snippets now direct customers to the
  same-origin `/signup` and `/dashboard` paths used by the working navigation.
- [x] Added a regression scan covering code/text snippets as well as authored
  anchors, so the blocked first-party hostname cannot return through a copy-
  paste example unnoticed.
- [x] Focused docs/CTA checks and the full **144-suite** release gate pass; the
  correction is included in deployed source `dd443a8c`.

## 2026-10-28 — same-origin auth CTA fix

- [x] Main navigation sign-in and Early Access signup now use `/signin` and
  `/signup` on the current origin, preserving attribution query parameters
  without forcing a blocked `app.trackmcp.com` hostname.
- [x] Website truth, CTA, and lint checks pass locally; deployed verification
  passed in App Runner workflow `40581600172` and authenticated smoke
  `40582650751`.

## 2026-10-28 — same-origin blog CTA fix

- [x] The two authored blog dashboard CTAs now use `/dashboard`; a source audit
  found no remaining first-party anchor hrefs that force `app.trackmcp.com`.
- [x] Marketing truth and sitewide CTA checks pass 16/16 locally; the fix is
  included in deployed source `dd443a8c`.

## 2026-10-28 — first-party CTA regression guard

- [x] Added a sitewide contract that rejects authored `href`/`to` anchors which
  force the Cloudflare-fronted `app.trackmcp.com` hostname. The five-check
  sitewide CTA suite passes locally.

## 2026-10-28 — OTEL public edge audit

- [x] Initial read-only checks using the default scripted user-agent found the
  public `https://trackmcp.com/api/v1/otel/v1/traces` path returns Cloudflare
  HTTP 403 HTML before the application, while the direct App Runner origin
  reaches the receiver and returns the expected validation response for an
  empty batch (HTTP 400). This is a managed bot-policy boundary, not evidence
  of successful ingestion.
- [x] Added explicit pilot-gate copy to the OpenTelemetry docs and Setup card:
  an HTML 403 must never be treated as accepted telemetry. The public edge
  write rule remains an external HOLD until corrected and rechecked.
- [ ] Publish the edge-compatible SDK source and re-run an authenticated,
  disposable OTEL span through the customer-facing hostname; an HTML 403 must
  remain a visible delivery failure rather than an accepted event.

## 2026-10-28 — transport observer documentation parity

- [x] Removed the stale TypeScript SDK README exclusion that incorrectly said
  the Node client adapter did not support SSE. The implementation and tests
  support the official Stdio, Streamable HTTP, and SSE transports; browser,
  Edge, Python, and custom transports remain outside this adapter boundary.
- [x] Reconciled the pilot gap ledger to name all three supported official
  transports. Protocol and docs-navigation contracts pass, and the full local
  release gate remains green at 144 suites.

## 2026-10-28 — modern client release identity alignment

- [x] Updated the modern MCP client's default `io.modelcontextprotocol/clientInfo`
  version from stale `0.1.22` to the published TypeScript SDK train `0.1.23`.
- [x] Updated the CLI integration example and all modern-client protocol
  fixtures to assert the active identity. SDK tests pass 105/105 and the full
  local release gate passes 144/144.

## 2026-10-28 — TypeScript SDK 0.1.24 publication

- [x] Bumped the TypeScript package and lockfile to `0.1.24` so the corrected
  modern-client identity was published without mutating the public `0.1.23`
  artifact.
- [x] Package tests (105/105), package-release audit, and production-smoke
  contracts (7/7) pass. Reviewed npm publication and clean-consumer checks
  passed in workflow `40569475423`; npm serves `@trackmcp/sdk@0.1.24` with
  verified integrity and provenance.

## 2026-10-28 — TypeScript SDK 0.1.24 deployment evidence

- [x] App Runner deployment workflow `40569470630` completed successfully for
  source `5b9627a`, including rollout, runtime identity, runtime-safety, and
  read-only production-smoke checks. The deployed application now contains the
  reconciled SDK/docs version references.

- [x] Corrected the public docs wording to say `0.1.24` is published with
  provenance now that npm and the clean-consumer workflow are verified; the
  previous “release candidate pending registry verification” phrase was stale.

## 2026-10-28 — stale-wording deployment verification

- [x] App Runner workflow `40570999509` completed successfully for `cffc2a0`.
  Hosted release gate, image build/push, rollout, read-only production smoke,
  running release identity, and runtime-safety checks all passed.

## 2026-10-28 — live documentation navigation audit

- [x] Read-only browser inspection of the deployed App Runner `/docs` route
  confirmed all 97 authored links expose pointer affordances and resolve to
  real destinations; no link rendered with a non-pointer cursor.
- [x] The live page exposes working navigation for TypeScript, transport
  observer, OAuth outcomes, CLI, Python, Go, .NET, REST API, OpenTelemetry,
  MCP protocol, and Authentication/OAuth documentation. Menu and Copy buttons
  also report `cursor: pointer` in the deployed DOM.

## 2026-10-28 — live dashboard unauthenticated entry audit

- [x] Read-only browser inspection of the deployed `/dashboard` route shows a
  clear, non-data-bearing empty state: “Your workspace is waiting. Sign in to
  create an API key and see how your MCP server is being used.”
- [x] The `Sign in to continue` CTA is visible, points to `/signin`, and
  reports `cursor: pointer`; no unauthenticated workspace data is exposed.

## 2026-10-28 — live sign-in handoff audit

- [x] The deployed `/signin` route renders an actionable email/password form,
  a visible sign-in button, password-recovery action, account-creation action,
  and a return link to the public site.
- [x] All five authentication controls report `cursor: pointer`; the route
  contains no dead CTA or unauthenticated workspace data. This is UI evidence
  only and does not claim credentialed login/UAT success.

## 2026-10-28 — live signup handoff audit

- [x] Following `Create an account` from the deployed sign-in route reaches
  `/signup` without submitting data. The page exposes bounded first/last name,
  email, password, confirmation, terms/privacy consent, and an explicit
  create-account action.
- [x] Terms, Privacy, Create account, Sign in, and return-home controls all
  report `cursor: pointer`. No account was created during this read-only audit;
  credentialed signup/email-verification evidence remains separate.

## 2026-10-28 — published-train smoke default alignment

- [x] Corrected the production pilot smoke harness to use the currently
  published train by default: `@trackmcp/sdk@0.1.23`, `@trackmcp/cli@0.1.12`,
  and `trackmcp@0.1.14`; its smoke user-agent is aligned to `0.1.23`.
- [x] Updated the smoke contract tests to assert those active defaults rather
  than the historical pre-recovery versions.
- [x] Focused smoke passed 7/7, package-release audit passed, and the full
  local release gate passed all 144 suites. Hosted CI is the remaining
  post-push confirmation for this source-only change.

## 2026-10-28 — complete local release-gate baseline

- [x] The complete local release gate passed **144 suites**, including
  accessibility, tenant isolation, privacy/export, protocol matrix, modern
  client fixtures, SDK/CLI/Python packed consumers, docs navigation, dashboard
  contracts, deployment contracts, worker health, and production-smoke
  workflow contracts.
- [x] Current focused UX audits also pass: docs navigation 8/8, sitewide CTAs
  4/4, dashboard contracts 64/64, and accessibility contracts 4/4.
- [ ] This is source/build evidence only. The release remains HOLD pending the
  documented owner approval, backup/PITR evidence, sustained worker freshness,
  credentialed lifecycle/UAT, and customer-owned protocol interoperability
  gates.

## 2026-10-28 — post-deployment full local gate recheck

- [x] Re-ran `npm run test:release-gate` from the current source after the
  coordinated release/deployment work; it completed successfully, including
  docs navigation/version, package consumers, privacy, tenant isolation,
  protocol, deployment, worker, accessibility, and evidence/external-gate
  contracts.
- [x] The coordinated SDK publication gate is now closed by the public npm and
  PyPI evidence recorded below. The owner, backup/PITR, sustained freshness,
  credentialed lifecycle/UAT, and customer-owned interoperability gates remain
  open.

## 2026-10-28 — current refresh-health evidence

- [x] Health workflow `40566829192` completed successfully and retained
  artifact `12764060428`. AWS scheduler cadence is proven at `4/4` invocations
  and `4/4` scheduled-success markers with zero errors.
- [x] The bounded worker drain triggered by the health collection completed
  successfully as workflow `40566911017`.
- [ ] Overall freshness remains `warning`: only `1/3` scheduled worker samples
  is in the current evaluation window and the observed maximum queue lag is
  `35,497,938 ms` (above the 15-minute pilot budget). Manual drains do not
  substitute for scheduled cadence evidence; no SLO pass is claimed.

## 2026-10-28 — published SDK train reconciliation (historical pre-recovery snapshot)

- This section records the pre-recovery public train (`0.1.22`/`0.1.11`/
  `0.1.13`) for auditability. The active public train is recorded in the
  staged-package recovery section below.

## 2026-10-28 — coordinated SDK release candidate prepared

- [x] Prepared one reviewed release train: `@trackmcp/sdk@0.1.23`,
  `@trackmcp/cli@0.1.12`, and `trackmcp==0.1.14`.
- [x] Updated active setup/docs examples and package manifests; historical
  registry rows remain unchanged and labeled as historical evidence.
- [x] Registry publication, provenance, and clean-consumer checks are now
  verified for the coordinated train by the recovery workflows below.

## 2026-10-28 — hosted release and deployment result

- [x] Hosted TrackMCP CI `40564093743` passed for source `91293a3` across
  web/JavaScript, Go, and .NET jobs.
- [x] App Runner deployment `40564093852` completed successfully for source
  `91293a3`.
- Historical workflow `40564834985` published the
  TypeScript package to npm's staging path but failed its bounded public
  registry verification; the public metadata endpoint still returns 404 for
  `@trackmcp/sdk@0.1.23`.
- Historical retry `40565575358` correctly stopped with npm `409 Conflict`
  because `0.1.23` is already staged. CLI and Python were not published by
  either run; subsequent recovery workflows completed the train.

## 2026-10-28 — staged package train recovery

- [x] npm now publicly serves `@trackmcp/sdk@0.1.23` with integrity
  `sha512-mVUgk8aPITr+wsajQLb/F+9BmZD/pQMPjcyZuxIqHnOeXZ52mpqS5Cssnf9BpsU8TfO7XnmdO3yXB+LrA1phUw==`
  and the public tarball URL.
- [x] Recovery publication workflow `40565931200` completed successfully for
  `@trackmcp/cli@0.1.12`; the npm metadata endpoint now returns version
  `0.1.12`.
- [x] Python recovery workflow `40566216611` completed successfully, uploaded
  the wheel and sdist, and created provenance attestation.
- [x] PyPI now publicly serves `trackmcp==0.1.14`; wheel SHA-256 is
  `64bd69e314b3415886e4ec3a56d2a598ff41d2567a122871e88867e4b24fa9f3` and
  sdist SHA-256 is
  `560dd3bb8435d9d08f219b04a52c42dadcc23d3f69103e9605bdc398b91153cc`.

## 2026-10-27 — Python public protocol-result contract validation

- [x] Corrected the release contract to assert the shipped public
  `record_protocol_result(...)` observer rather than the private helper name
  that the runtime smoke no longer calls.
- [x] Focused nonpublished-SDK contract tests passed 16/16 and the Python
  runtime smoke passed with seven metadata-only events and no private payload
  markers crossing the serialized boundary.
- [x] Hosted CI run `40559178999` passed web/JavaScript, Go, and .NET jobs on
  source `aca361f`.
- [x] Follow-up hosted CI run `40560443098` passed web/JavaScript, Go, and
  .NET jobs on source `eeafadb` after the ledger-provenance contract was
  reconciled.
- [ ] This validates the SDK source and privacy smoke only; authenticated
  production UAT and the remaining external protocol lifecycle gates stay
  open.

## 2026-10-27 — cross-language protocol-result transport parity

- [x] Go and .NET now expose backward-compatible transport-aware result
  helpers alongside their existing APIs. Only caller-verified `stdio`,
  `streamable_http`, `sse`, and `custom` labels are accepted; unknown labels
  are rejected and no response content enters telemetry.
- [x] Go allowlist/privacy coverage and shared source contracts passed locally;
  the local environment has no Go/.NET compiler.
- [x] Hosted CI run `40561176682` passed web/JavaScript, Go, and .NET jobs on
  source `15a34ff`.
- [ ] This closes SDK transport labeling parity only; transport-owned
  reconnect/replay, authenticated production interoperability, and remaining
  protocol lifecycle rows remain separately tracked.

## 2026-10-27 — transport-aware result smoke validation

- [x] Go and .NET hosted smoke fixtures now call the public transport-aware
  result helpers and assert that the allowlisted transport survives the
  serialized ingest boundary without private result content.
- [x] Hosted CI run `40562115220` passed web/JavaScript, Go, and .NET on
  source `53ea054`.
- [ ] This is SDK/runtime-smoke evidence only; transport-owned reconnect,
  authenticated interoperability, and other external protocol gates remain
  open.

## 2026-10-27 — Python protocol transport parity

- [x] `record_protocol_signal` now preserves an explicitly supplied allowlisted
  transport (`stdio`, `streamable_http`, `sse`, or `custom`) while rejecting
  unknown values and retaining metadata-only privacy behavior.
- [x] Python SDK unit tests (38), runtime smoke, and `git diff --check` passed;
  implementation commit: `aa15534`.
- [ ] This closes transport labeling parity only. Authenticated production UAT,
  transport-owned reconnect/replay, and broader protocol lifecycle boundaries
  remain separately tracked.

## 2026-10-27 — hosted validation for Python transport parity green

- [x] CI run `40556845457` passed on source `aa15534`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The hosted web job passed the release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.
- [ ] This confirms the bounded SDK change and build integrity only; it does
  not close authenticated production UAT or the remaining partial protocol
  lifecycle boundaries.

## 2026-10-27 — hosted validation for bounded Python protocol results green

- [x] CI run `40557588800` passed on source `8c506a1`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The hosted web job passed the release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.
- [ ] This confirms the bounded observer implementation only; authenticated
  production UAT and complete protocol lifecycle support remain open.

## 2026-10-27 — hosted validation for Python protocol metadata parity green

- [x] CI run `40558148645` passed on source `83a1335`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The hosted web job passed the release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.
- [ ] This validates the bounded metadata projection only; authenticated UAT
  and complete protocol lifecycle support remain open.

## 2026-10-27 — hosted validation for latest ledger commit green

- [x] CI run `40556006656` passed on source `f67b3c2`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.
- [ ] This confirms engineering/build integrity only; worker freshness, owner
  approval, recovery, privacy, synthetic-data, credentialed-UAT, and protocol
  boundary gates remain separately tracked.

## 2026-10-27 — hosted validation for prior ledger commit green

- [x] CI run `40555426746` passed on source `49d678e`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.
- [ ] This confirms engineering/build integrity only; worker freshness, owner
  approval, recovery, privacy, synthetic-data, credentialed-UAT, and protocol
  boundary gates remain separately tracked.

## 2026-10-27 — hosted validation for prior ledger commit green

- [x] CI run `40554974708` passed on source `7e96236`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.
- [ ] This confirms engineering/build integrity only; worker freshness, owner
  approval, recovery, privacy, synthetic-data, credentialed-UAT, and protocol
  boundary gates remain separately tracked.

## 2026-10-27 — hosted validation for prior ledger commit green

- [x] CI run `40554412283` passed on source `c158d0b`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.
- [ ] This confirms engineering/build integrity only; worker freshness, owner
  approval, recovery, privacy, synthetic-data, credentialed-UAT, and protocol
  boundary gates remain separately tracked.

## 2026-10-27 — hosted validation for latest readiness ledger green

- [x] CI run `40553980253` passed on source `a68f2c0`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.
- [ ] This remains engineering/build evidence only; worker freshness, owner
  approval, recovery, privacy, synthetic-data, credentialed-UAT, and protocol
  boundary gates remain separately tracked.

## 2026-10-27 — hosted validation for latest ledger commit green

- [x] CI run `40553396900` passed on source `01544e5`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.
- [ ] This confirms source/build integrity only; worker freshness, owner
  approval, recovery, privacy, synthetic-data, credentialed-UAT, and protocol
  boundary gates remain separately tracked.

## 2026-10-27 — hosted validation for ledger commit `f8334bd` green

- [x] CI run `40552961446` passed; web/JavaScript, Go, and .NET jobs completed
  successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.
- [ ] This remains engineering/build evidence only; worker freshness, owner
  approval, recovery, privacy, synthetic-data, credentialed-UAT, and protocol
  boundary gates remain separately tracked.

## 2026-10-27 — hosted validation for latest ledger commit green

- [x] CI run `40552504131` passed on source `f71f1ae`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.
- [ ] This confirms the committed readiness evidence and does not close the
  separately tracked worker-freshness, owner-approval, recovery, privacy,
  synthetic-data, credentialed-UAT, or protocol-boundary gates.

## 2026-10-27 — hosted validation for readiness evidence green

- [x] CI run `40551973916` passed on source `2a497d1`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.

## 2026-10-27 — hosted validation for readiness ledger green

- [x] CI run `40551491583` passed on source `9f45a70`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.

## 2026-10-27 — hosted validation for latest readiness evidence green

- [x] CI run `40550932268` passed on source `b1d2157`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.

## 2026-10-27 — hosted validation for final ledger correction green

- [x] CI run `40550439416` passed on source `c8321e9`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.

## 2026-10-27 — hosted validation completed successfully

- [x] CI run `40549843654` passed on source `6deebf3`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.

## 2026-10-27 — hosted validation for release ledger green

- [x] CI run `40549321866` passed on source `a9c0cfb`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.

## 2026-10-27 — hosted validation for ledger evidence green

- [x] CI run `40548842727` passed on source `0511c4b`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.

## 2026-10-27 — hosted release validation green

- [x] CI run `40548247294` passed on source `270be02`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.

## 2026-10-27 — hosted readiness-ledger gate green

- [x] CI run `40547837464` passed on source `1bba4f1`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the release gate, lint, production build, TypeScript
  SDK and CLI packed-consumer checks, Python SDK checks, and runtime smoke.

## 2026-10-27 — hosted ledger-header verification green

- [x] CI run `40547368635` passed on source `9056a9a`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke. This verifies the corrected readiness-ledger pointer without changing
  the documented external pilot gates.

## 2026-10-27 — hosted release gate corrected and green

- [x] CI run `40538663963` passed on source `33347a3`; web/JavaScript, Go, and
  .NET jobs all completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke. The prior run's failure was limited to the freshness-evidence wording
  contract and is resolved.

## 2026-10-27 — hosted source-pointer verification green

- [x] CI run `40539236364` passed on source `9f7ee43`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job again passed the full release gate, lint, production build,
  SDK/CLI packed-consumer checks, Python SDK checks, and runtime smoke after the
  ledger's current-main pointer was reconciled.

## 2026-10-27 — hosted ledger-record verification green

- [x] CI run `40539957866` passed on source `baf5639`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK tests and packed consumer, CLI tests and packed consumer,
  Python SDK checks, and runtime smoke.

## 2026-10-27 — hosted readiness-header verification green

- [x] CI run `40540678442` passed on source `0bd4d88`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke after the readiness header was aligned with `main`.

## 2026-10-27 — hosted snapshot-evidence verification green

- [x] CI run `40541690723` passed on source `e971f9c`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke after the readiness snapshot was reconciled to the current deployment.

## 2026-10-27 — hosted ledger verification green

- [x] CI run `40542404919` passed on source `d829854`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.

## 2026-10-27 — hosted final snapshot gate green

- [x] CI run `40542835261` passed on source `0edd3a8`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.

## 2026-10-27 — hosted publication-ledger verification green

- [x] CI run `40543324899` passed on source `46c2330`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.

## 2026-10-27 — hosted final-ledger verification green

- [x] CI run `40543814863` passed on source `e7f0d66`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.

## 2026-10-27 — hosted release-train record verification green

- [x] CI run `40544789841` passed on source `f4fffa6`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.

## 2026-10-27 — hosted release-train final verification green

- [x] CI run `40545234500` passed on source `cde4ba6`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.

## 2026-10-27 — hosted publication gate verification green

- [x] CI run `40545775624` passed on source `7c392b6`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.

## 2026-10-27 — hosted final publication gate green

- [x] CI run `40546245124` passed on source `a5ecccd`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.

## 2026-10-27 — hosted final evidence gate green

- [x] CI run `40546655575` passed on source `d188c26`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.

## 2026-10-27 — hosted release-train verification green

- [x] CI run `40544302264` passed on source `c131116`; web/JavaScript, Go, and
  .NET jobs completed successfully.
- [x] The web job passed the full release gate, lint, production build,
  TypeScript SDK and CLI packed-consumer checks, Python SDK checks, and runtime
  smoke.

## 2026-10-27 — scheduled health evidence renewed

- [x] Scheduled health workflow `40502266095` completed successfully and
  retained artifact `refresh-worker-health-40502266095`.
- [x] The report proves 3/3 AWS scheduler invocations, 4/4 scheduled-success
  EMF markers, zero scheduler errors, and 734 processed records.
- [ ] The worker freshness gate remains open: only 1/3 scheduled application
  samples are in the evaluation window and maximum queue lag is
  `3,506,514 ms`, exceeding the `900,000 ms` pilot budget.

## 2026-10-27 — post-publication docs deployment verified

## 2026-10-27 — hosted cross-language verification renewed

- [x] Hosted CI run `40534695517` passed on source `d42b577`: Go and .NET
  compile/smoke jobs passed, and the web/JavaScript release gate passed after
  the historical deployment-evidence contract was reconciled.
- [x] This closes the previously missing hosted compiler evidence for the
  reviewed Go/.NET observer parity. It does not publish Go/.NET packages or
  close customer-owned OAuth/transport UAT.

## 2026-10-27 — refresh scheduler cadence evidence renewed

- [x] Health workflow `40493587359` completed successfully and retained the
  redacted report artifact `refresh-worker-health-40493587359`.
- [x] The report proves the AWS Lambda invocation cadence (`3/3`) and the
  end-to-end `TrackMCP/RefreshScheduler:ScheduledSuccess` marker (`3/3`) in
  CloudWatch EMF. This closes the prior IAM/log-marker evidence gap.
- [ ] The broader worker freshness gate remains open: only `1/3` scheduled
  application-worker samples are in the evaluation window, the state is
  `insufficient_data`, and maximum queue lag exceeds the 15-minute budget.

- [x] App Runner workflow `40524668419` completed successfully for immutable
  source `506be89f010b5da15cad8d1f02421449a65fa660`. Release gate, image/digest
  verification, rollout readiness, read-only production smoke, immutable
  release identity, and runtime-safety audit all passed.
- [x] Retained redacted artifacts are `app-runner-host-506be89f010b5da15cad8d1f02421449a65fa660`,
  `production-smoke-506be89f010b5da15cad8d1f02421449a65fa660`, and
  `runtime-flags-506be89f010b5da15cad8d1f02421449a65fa660`.
- [ ] This deployment verifies the published SDK/documentation reconciliation
  and current runtime identity; it does not close sustained worker freshness,
  backup/PITR, privacy acceptance, credentialed mutation UAT, or release-owner
  acceptance gates.

## 2026-10-27 TypeScript OAuth observer parity milestone

- [x] The TypeScript SDK now exposes `recordAuthorizationOutcome(method,
  statusCode, sessionId?)` through both the `TrackMCPClient` API and the
  `withTrackMCP(...).trackmcp` wrapper. It accepts only bounded method names
  and canonical `401`/`403` statuses, emitting the same
  `unauthorized`/`forbidden` metadata boundary as Python, Go, and .NET.
- [x] Added a transport-independent public-wrapper regression test proving
  unsupported statuses, unsafe method strings, and secret-like input are not
  retained. README and protocol-matrix wording now document the explicit
  helper alongside automatic client-adapter observation.
- [ ] This remains observer-only. OAuth discovery, registration, token
  exchange, refresh, consent, revocation, and authenticated external-provider
  interoperability remain outside the product until an external integration
  contract and UAT are supplied.

## 2026-10-27 cross-SDK OAuth documentation parity milestone

- [x] Python, Go, and .NET integration guides now expose copyable examples for
  their bounded authorization-outcome helpers, matching the TypeScript guide.
- [x] A protocol contract checks all four public SDK guides for `401`/`403`
  handling and explicit bearer-token/privacy boundaries; focused contracts,
  lint, the 178-route build, and the full 144-suite release gate passed.
- [x] The reviewed TypeScript API is now published as `@trackmcp/sdk@0.1.22`;
  Python remains on the unchanged published `trackmcp==0.1.13` train. Registry
  integrity, provenance, and clean-consumer evidence are recorded in the
  package-readiness record.

## 2026-10-27 TypeScript SDK publication reconciliation

- [x] A direct inspection of the public `@trackmcp/sdk@0.1.21` tarball proved
  that it does not contain `recordAuthorizationOutcome`, while the source now
  carries the helper and is versioned as release candidate `0.1.22`.
- [x] Updated the active runbook, execution plan, package-readiness record, and
  source metadata to distinguish the reviewed `0.1.22` candidate from the
  installable `0.1.21` baseline. This prevents the new API from being claimed
  as public before registry verification.
- [x] Reviewed release candidate `0.1.22` was published by workflow
  `40519934213` from main `5256cdf`; the public tarball contains the helper and
  reports integrity `sha512-w3p01rayFpArLvTWgWP5VvsHLdMrDVZq6V9LNak++WP4LVZRmDgjH+tza8JzxRNM1SdmH9wl/y9XXffy8ipHcw==`.
- [x] A direct clean-consumer download verified the published helper. The
  failed concurrent attempt `40519986407` was a registry staged-version
  conflict, not a source or publication-integrity failure.

## 2026-10-27 CLI proxy documentation discoverability milestone

- [x] Added a first-class `/docs/cli` page covering the bounded stdio proxy
  launcher, exact invocation, byte-preserving forwarding, metadata-only privacy
  boundary, fail-open delivery behavior, HTTPS requirement, and unsupported
  hosted HTTP/SSE/OAuth/replay claims.
- [x] Added the CLI proxy to the SDK documentation sidebar and the main docs
  integration cards so the capability is reachable from the product's normal
  documentation paths rather than only from the package README.
- [x] Production build generated `/docs/cli`; lint and the focused proxy tests
  remain green.
- [x] The CLI proxy is now installable from published `@trackmcp/cli@0.1.11`;
  registry integrity, provenance, and clean-consumer evidence are recorded in
  the package-readiness record.
- [ ] Hosted proxy behavior, OAuth exchange, durable replay, and customer-owned
  transport UAT remain explicitly outside this local launcher milestone.

## 2026-10-27 CLI proxy lifecycle hardening milestone

- [x] The bounded stdio launcher now propagates parent stdin EOF to the child
  process, so a server waiting for stream completion can terminate cleanly.
- [x] Added a regression test for EOF propagation; focused proxy tests, lint,
  build, and the full 144-suite release gate passed.
- [ ] This remains a local launcher boundary. Hosted proxying, OAuth exchange,
  replay/durable reconnect, and customer-owned transport UAT are not implied.

## 2026-10-27 CLI proxy input-boundary hardening milestone

- [x] Proxy endpoint validation now parses a URL, requires HTTPS, rejects
  embedded credentials, and bounds the endpoint length.
- [x] Service and environment labels are now allowlisted and bounded before
  telemetry construction; unsafe runtime and CLI inputs have regression tests.
- [x] Focused proxy tests, lint, production build, and the full 144-suite
  release gate passed.
- [ ] This does not enable hosted proxying or OAuth. Those remain explicit
  external/deferred boundaries in the protocol matrix.

## 2026-10-27 bounded OAuth-outcome observation milestone

- [x] The Node client transport observer now records a metadata-only
  authorization marker for canonical `401` and `403` protocol errors,
  distinguishing `unauthorized` from `forbidden` without retaining challenge
  headers, resource-metadata URLs, bearer credentials, or provider text.
- [x] Added privacy regression coverage for both outcomes and verified the
  clean TypeScript package consumer suite (104 tests).
- [x] Updated the public SDK boundary and protocol matrix: this is observer
  evidence only, not OAuth discovery, registration, token exchange, refresh,
  or proxy behavior.
- [ ] External OAuth-server integration, consent/PKCE policy, revocation,
  tenant binding, and authenticated interoperability UAT remain required
  before any token-handling capability can be enabled.

## 2026-10-27 Go SDK authorization-observer parity milestone

- [x] Added `Client.RecordAuthorizationOutcome` for canonical `401`/`403`
  responses. It emits the same bounded `unauthorized`/`forbidden` markers as
  the Node observer and never accepts challenge headers, URLs, tokens, or
  provider text.
- [x] Added Go unit coverage and public SDK documentation for the boundary.
- [x] The local environment has no Go toolchain, but hosted CI run
  `40534695517` passed the Go compile/smoke job for this source.
- [ ] Go package publication remains a separate release decision; OAuth remains
  observer-only.

## 2026-10-27 — final hosted CI reconciliation

- [x] CI run `40536719713` completed successfully on the current publication
  documentation source: web/JavaScript, Go, and .NET jobs all passed.
- [x] The source, package train, deployed runtime, and hosted verification
  references are now consistent; no deployment is claimed for the docs-only
  source changes after `506be89`.

## 2026-10-27 Python SDK authorization-observer parity milestone

- [x] Added `record_authorization_outcome` for canonical `401`/`403`
  responses with the same bounded `unauthorized`/`forbidden` metadata and
  secret-free boundary as the Node and Go helpers.
- [x] Added Python privacy regression coverage; the local Python suite passes
  38 tests and the public README documents the caller-owned OAuth boundary.
- [ ] Python package publication remains part of the coordinated release train;
  OAuth discovery, token exchange, refresh, and consent remain unsupported.

## 2026-10-27 .NET SDK authorization-observer parity milestone

- [x] Added `RecordAuthorizationOutcome` for canonical `401`/`403` responses,
  including bounded status metadata and secret-free `unauthorized`/`forbidden`
  outcomes.
- [x] Extended the .NET smoke fixture to cover both outcomes and reject other
  status codes; documentation now states the caller-owned OAuth boundary.
- [x] The local environment has no .NET toolchain, but hosted CI run
  `40534695517` passed the .NET compile/smoke job for this source.
- [ ] .NET package publication remains a separate release decision; OAuth
  remains observer-only.

## 2026-10-27 OAuth observer parity contract milestone

- [x] The protocol matrix now names TypeScript, Python, Go, and .NET as the
  four SDKs that expose the same bounded authorization-outcome boundary.
- [x] Added a release-gate contract that checks all four source surfaces retain
  `401`/`403` handling and the `unauthorized`/`forbidden` vocabulary.
- [ ] This contract prevents source drift but does not replace Go/.NET compiler
  and hosted runtime evidence; those remain explicit release gates.

## 2026-10-27 health-state correction deployment

- [x] App Runner deployment `40494157458` rolled out immutable commit
  `9026fa63fdc9b8082372fd50fda93077b8162998` successfully. Hosted release
  gate, rollout, read-only production smoke, immutable identity, runtime
  safety, and redacted evidence uploads all passed.
- [x] Authenticated production smoke `40495081946` passed for the same
  deployed commit; artifact `12729958118` reverified bounded read models,
  tenant isolation, revoked-key rejection, and API-key mutation denial.
- [ ] Backup/PITR, privacy acceptance, credentialed customer-owned UAT, and
  release-owner acceptance remain external gates.

## 2026-10-27 health-report semantics correction

- [x] The health engine now treats a healthy, three-sample AWS scheduler
  window as sufficient production scheduler evidence even when GitHub recovery
  samples are fewer than three. Historical stale or failed worker summaries
  remain visible and still produce warnings.
- [x] Added regression coverage for the AWS-proven/fewer-GitHub-samples case;
  the local 143-suite gate, lint, build, and hosted checks passed.

## 2026-10-27 catalog-correlation deployment verification (latest)

- [x] App Runner deployment run `40489912233` rolled out immutable commit
  `56c0401b9e040149159cfc8071cf238bdc4ed997` successfully.
- [x] The hosted release gate, image/digest verification, rollout readiness,
  read-only production smoke, immutable release-identity check, runtime-safety
  audit, and redacted evidence uploads all passed in deployment job
  `122141218771`.
- [x] Authenticated production smoke workflow `40490936541` also passed against
  the same immutable deployed commit, rechecking dashboard read models,
  workspace isolation, revoked-key rejection, and API-key mutation denial.
- [ ] Scheduler cadence, backup/PITR, privacy acceptance, credentialed
  customer-owned UAT, and release-owner acceptance remain external gates.

## 2026-10-27 refresh-health log-read permission verification

- [x] Read-only health workflow `40491400580` completed successfully after the
  IAM policy update. Its report confirms `scheduled_successes_available: true`,
  proving the workflow can now query the bounded scheduler-success marker.
- [ ] The scheduler gate remains open: only one scheduled sample was observed,
  AWS metrics reported zero current invocations, and the report is
  `insufficient_data` with a freshness breach. Permission availability is not
  evidence of a healthy cadence.

## 2026-10-27 scheduler re-enable and invocation evidence

- [x] Scheduler deployment run `40491826607` completed successfully with
  `enable_schedule=true` and metadata-only evidence collection. The retained
  artifact `12728353468` contains five fresh Lambda log streams for the
  deployed scheduler function, confirming invocation activity after the
  re-enable.
- [ ] CloudWatch invocation/error datapoints were not yet available in that
  bounded collection window, so the sustained three-sample cadence and
  freshness SLO remain open.

## 2026-10-27 scheduler health after re-enable

- [x] Health workflow `40492317740` (artifact `12728574033`) observed one
  scheduled invocation and one scheduled-success marker with zero errors.
  Scheduler evidence is enabled and currently healthy for that sample.
- [ ] The cadence gate still requires three scheduled samples; the report is
  therefore `insufficient_data` and the broader freshness SLO remains open.

## 2026-10-27 scheduler health second sample

- [x] Health workflow `40493000885` observed two scheduled invocations and two
  scheduled-success markers with zero errors; scheduler evidence remains
  healthy for all observed samples.
- [ ] The required three scheduled samples are not yet available, so the
  sustained cadence and freshness gates remain open.

## 2026-10-27 scheduler cadence gates proven

- [x] Health workflow `40493587359` proves three AWS Lambda invocations and
  three scheduled-success markers in the bounded CloudWatch window, with zero
  errors or scheduled failures.
- [x] `aws_scheduler_cadence_gate` and `aws_end_to_end_cadence_gate` are now
  `proven`.
- [ ] The overall worker health state remains `insufficient_data`: only one
  GitHub-scheduled worker sample is available and the report retains a
  historical freshness breach. The application freshness SLO is therefore
  still open despite the AWS scheduler gates passing.

## 2026-10-27 IAM policy evidence reconciliation

- [x] The signed-in AWS IAM console was rechecked against the documented
  `TrackMCPEnableDistributedRateLimit` deployment permission. The previously
  bookmarked **managed-policy** ARN now returns `Policy ... was not found`.
- [x] The role's inline-policy view now provides authoritative evidence:
  `GitHubActionsDeployRole` lists three customer-inline policies, including
  `TrackMCPEnableDistributedRateLimit`. Its read-only preview is resource
  scoped to `apprunner:UpdateService` on the `trackmcp-web` App Runner service
  and `iam:PassRole` on `AppRunnerECRAccessRole`.
- [x] The stale managed-policy ARN is therefore not a missing permission and
  no duplicate managed policy should be created.

## 2026-10-27 SDK release-train publication

- [x] Source changes after the published `@trackmcp/sdk@0.1.20` and
  `trackmcp==0.1.12` artifacts were identified as public SDK changes rather
  than dashboard-only work.
- [x] The batch train published without touching the unchanged CLI:
  `@trackmcp/sdk@0.1.21`, `trackmcp==0.1.13`, and existing
  `@trackmcp/cli@0.1.10`.
- [x] Local package-release audit, TypeScript SDK tests/packed-consumer check,
  Python unit tests, and publish-workflow contracts passed.
- [x] npm/PyPI registry metadata, immutable checksums, provenance, and exact
  clean-consumer downloads are recorded in the package release-readiness file.
  The first npm workflow’s propagation timeout is retained as an operational
  caveat; it did not invalidate the independently verified artifact.

## 2026-10-27 hosted package-consumer timeout hardening

- [x] Repeated deployment attempts showed the hosted TypeScript SDK package
  consumer subprocess exceeded the previous 180-second child-process limit
  despite passing locally. The release gate now uses a bounded 300-second
  limit, with a matching contract test; this changes no SDK assertions or
  publication contents.
- [x] The next deployment run completed the hosted package-consumer gate and
  post-deploy smoke against the published-source commit; see run
  `40484535761` below.

## 2026-10-27 deployment verification after timeout hardening

- [x] Deployment run `40484535761` for `b2100af` passed the full hosted release
  gate after the 300-second package-consumer timeout fix.
- [x] The same run successfully reconciled the ECR image digest, rolled out the
  App Runner service, passed read-only production smoke, verified the running
  release identity, and passed the runtime-safety audit. Redacted evidence was
  uploaded for the smoke, App Runner host, and runtime flags.
- [x] The prior 502 smoke on run `40480967920` is superseded by this verified
  rollout; it remains recorded as a transient failed attempt rather than being
  hidden or relabeled as success.

## 2026-10-27 catalog snapshot evidence milestone

- [x] Authenticated analytics and the Overview protocol panel now show
  notification-family catalog counts separately from versioned catalog
  snapshots, computed diffs, and truncated rows.
- [x] The response and dashboard state explicitly that notification counts are
  not correlated to snapshot versions; no version is inferred from a
  list-changed notification.
- [x] The reviewed notification-to-snapshot correlation is now implemented as
  a bounded evidence join; authenticated cross-transport UAT remains open.

## 2026-10-27 bounded catalog correlation implementation

- [x] Analytics now performs a privacy-safe, server-side evidence join for
  catalog list-change notifications when the notification and snapshot share
  the same server, environment, and catalog family within a ten-minute window.
- [x] The projection reports matched, ambiguous, and unmatched notification
  counts by catalog family. Ambiguous candidates remain unresolved and no
  snapshot version is inferred from a notification.
- [x] Added pure correlation tests covering same-scope matching, scope
  isolation, bounded windows, and ambiguity handling; focused analytics and
  dashboard contract tests pass (89/89).
- [ ] Authenticated cross-transport UAT and production evidence remain open;
  the join is correlation evidence and does not prove causality or delivery.

## 2026-10-27 catalog correlation deployment verification

- [x] App Runner deployment run `40487982157` completed successfully for
  `c5eac7b` after the hosted release gate, image/digest reconciliation, port
  reconciliation, and rollout wait.
- [x] The same run passed read-only production smoke; the deployed runtime now
  contains the v1 analytics and v2 catalog correlation projection.
- [ ] Authenticated customer-owned transport UAT, scheduler freshness,
  backup/PITR, privacy acceptance, and release-owner gates remain open.

## 2026-10-27 completion evidence milestone

- [x] Completion analytics now exposes explicit request/response matches and
  unmatched requests using the existing privacy-safe interaction hash.
- [x] Capability advertisement status remains separate from observed outcomes;
  suggestion values and request contents are never returned.
- [ ] Broader transport fixtures and authenticated completion UAT remain open.

## 2026-10-27 elicitation decision evidence milestone

- [x] TypeScript and Python observers preserve only explicit `accept`,
  `decline`, or `cancel` decisions for elicitation responses.
- [x] Analytics and the dashboard keep these protocol decisions separate from
  business approval and retain no submitted values or content.
- [ ] Broader cross-language fixtures and authenticated sampling/elicitation
  UAT remain open.

- [x] Go and .NET observers now use the same metadata-only decision allowlist;
  hosted cross-language compile/smoke remains the runtime evidence source.

- [x] Public protocol and SDK documentation now exposes the decision evidence
  and its non-approval/privacy limitation consistently.

## 2026-10-27 capability-negotiation evidence milestone

- [x] Analytics now reports bounded requests observed without a same-scope
  capability advertisement, with explicit negotiation-only caveats.
- [ ] Authenticated modern interoperability and peer-owned rejection behavior
  remain external UAT gates.

The health report exposes `scheduled_cadence_gate` separately from operational
`state`, plus `aws_scheduler_cadence_gate` and
`aws_end_to_end_cadence_gate`. AWS metric health can be proven while the
stricter application/end-to-end cadence gates remain pending. Manual and
recovery runs never count as scheduled evidence.

## 2026-10-27 manual refresh-worker recovery evidence

- [x] Explicit recovery run `40446099143` completed successfully on the
  current mainline and retained artifact `12707938220`. It executed ten
  bounded batches with zero processed, zero failed, zero retryable jobs, zero
  timeouts, and `freshness_slo: no_backlog_observed` (`max_queue_lag_ms: 0`).
- [ ] This was a deliberate `workflow_dispatch` recovery run, not an
  EventBridge-scheduled sample. It therefore improves current freshness
  evidence without closing the separate 0/3 scheduled-cadence gate.

The deployed application is the runtime-verified App Runner release
(`70534428fd69a4fa5a07f46adad504a32fdfe262`, workflow `40451066166`).
Credentialed two-workspace auth smoke passed for this exact image; key lifecycle
mutation, customer-owned endpoint UAT, scheduler freshness, backup/PITR, and
owner acceptance remain separate open gates.

## 2026-10-27 latest scheduler-health evidence

- [x] Enablement workflow `40445610213` succeeded and retained scheduler
  metadata artifact `12708211784`.

- [x] Health workflow `40445804232` retained artifact `12708665678` with
  `state: healthy`, eight bounded samples, zero stale runs, zero failed runs,
  and maximum queue lag `105384 ms` (inside the `900000 ms` budget).
- [x] AWS scheduler metadata reported `enabled: true`, two metric datapoints,
  three invocations, and zero errors; no secret, request body, or log content
  was retained.
- [x] The new `aws_scheduler_cadence_gate` is proven from that enabled,
  zero-error metrics window; this is operational scheduler evidence only.
- [ ] The same report records `scheduled_sample_count: 0` against a minimum of
  three. Manual/recovery samples cannot close the sustained scheduled-cadence
  gate, so the release remains HOLD.

## 2026-10-27 latest refresh-worker evidence

- [x] Refresh-worker workflow `40416004272` completed ten bounded batches with
  20 processed, 20 succeeded, zero retryable jobs, zero failed jobs, and no
  timeouts. Its redacted summary artifact is `12695217713`.
- [ ] The same artifact reports `freshness_slo: stale` with maximum queue lag
  `4190625 ms` versus the `900000 ms` pilot budget. The lag improved from the
  prior sample but still does not prove the pilot freshness SLO.

## 2026-10-27 interaction accessibility deployment checkpoint

- [x] App Runner deployment workflow `40412512143` completed successfully for
  the merged interaction-accessibility runtime SHA `1624d9a2e6128feaffe1bfb83746b74a972ae311`.
- [x] Authenticated production smoke workflow `40413417880` completed
  successfully and retained artifact `12694805391` for that deployed runtime.
- [ ] This confirms deployment and authenticated read-only smoke only. It does
  not close key lifecycle mutation UAT, worker freshness, backup/PITR, or final
  pilot-owner acceptance gates.

## 2026-10-27 refresh-worker freshness checkpoint

- [x] Refresh-worker workflow `40406070475` completed its ten bounded batches
  without worker failures: 44 processed, 44 succeeded, zero retryable or
  failed jobs, and no timeouts. Its redacted summary artifact is
  `12690586639`.
- [ ] The same artifact reports `freshness_slo: stale` with maximum queue lag
  `9517787 ms` versus the `900000 ms` pilot budget. This is stronger current
  evidence of the open freshness gate, not a pilot-ready claim.

## 2026-10-27 dashboard interaction accessibility checkpoint

- [x] PR #597 merged as `a767ff88748880b45c42a5c975a8a0e4ebaa1a6`. The shared
  dashboard date-range disclosure, range apply action, issue action-queue
  controls, and one-time connection-key copy action now expose visible
  keyboard focus rings alongside their pointer affordances.
- [x] The dashboard contract now protects these shared controls from regressing;
  the focused dashboard contract (64 tests), accessibility contract (3 tests),
  lint, and full 137-suite release gate passed. Hosted Go, .NET, and web checks
  passed for the merge commit.
- [ ] This closes the audited keyboard-focus gaps only. Production deployment,
  key lifecycle UAT, worker freshness, backup/PITR, and pilot-owner acceptance
  gates remain independently open below.

## 2026-10-27 repository-wide interaction accessibility checkpoint

- [x] PR #599 merged as `1624d9a2e6128feaffe1bfb83746b74a972ae311`. The docs
  sidebar, onboarding checklist, and browser MCP tester now give every audited
  link, disclosure, action, copy, remove, run, cancel, and reset control a
  visible keyboard focus ring while retaining the pointer affordance.
- [x] The accessibility contract now inventories these three surfaces; focused
  accessibility/docs-navigation contracts, lint, and the full 137-suite release
  gate passed. Hosted Go, .NET, and web checks passed for the merge commit.
- [ ] This closes the repository-wide audited focus-ring gaps only. Production
  deployment, key lifecycle UAT, worker freshness, backup/PITR, and pilot-owner
  acceptance gates remain independently open below.

## 2026-10-27 evidence-document freshness

- [x] PR #580 merged as `243d546eb9268a5da87d875e89aaad62ae8335bd`. The stale
  delivery-status snapshot is now explicitly marked historical and points to
  this ledger, the current release record, and the external-gate register.
- [x] Active release artifacts remain anchored to the runtime-verified
  application SHA above; docs-only commits are not represented as new runtime
  deployments.

## 2026-10-27 active-evidence contract hardening

- [x] PR #582 merged as `d5efd745aba10ae6fd3f5a60a0d2c7f3cb3a50cb`. The pilot
  acceptance contract now scopes assertions to the active release sections and
  checks the current deployed SHA, App Runner run, authenticated artifact, and
  scheduler evidence instead of matching historical IDs elsewhere in the docs.
- [x] The full 137-suite release gate, lint, and hosted Go/.NET/web checks passed.

## 2026-10-27 active-evidence contract release

- [x] PR #583 merged as `be1445fd336992a6ad9d620222bc803e36dacf7b`. The ledger
  now records the active-evidence contract milestone separately from the
  runtime-verified application release.

## 2026-10-27 backup/PITR evidence refresh

- [x] Signed-in Supabase production-project inspection reached Database →
  Backups and the Point in time route. The project remains on the Free Plan;
  no scheduled backup, PITR restore point, restoration contact, or completed
  rehearsal was visible. No SQL, data query, or destructive operation was run.
- [ ] Queue item 157 remains an infrastructure-owner gate requiring an
  explicitly accepted backup limitation or a tested recovery reference.

## 2026-10-27 backup evidence release

- [x] PR #585 merged as `9a8b64031b5767c6228c88b0a74020cd1b5dc289`. The fresh
  Supabase backup/PITR inspection is now part of the authoritative external-gate
  evidence rather than an untracked browser observation.

## 2026-10-27 disabled scheduler deployment evidence

- [x] Disabled scheduler deployment workflow `40397368253` failed closed before
  provisioning because App Runner redacted the runtime secret mapping from
  `describe-service`; no secret value or infrastructure resource was exposed.
- [x] After correcting the App Runner metadata path, retry `40398170070`
  reproduced the same redaction boundary. PR #576 (`f4084dc`) now preserves
  automatic discovery when available and accepts only an explicitly supplied,
  non-sensitive Secrets Manager ARN fallback.
- [ ] A valid `worker_token_secret_arn` input and operator execution of the
  disabled deployment remain required before endpoint/token, DLQ/alarm, and
  three-sample freshness evidence can be collected. Schedule enablement remains
  disabled by default.

## 2026-10-27 refresh scheduler deployment hardening

- [x] PR #573 merged as `8e70585f7b38b8bbd76faa41e535c591d7b0d15e`. The manual
  scheduler deployment now discovers the App Runner service URL and the
  `TRACKMCP_REFRESH_WORKER_SECRET` Secrets Manager ARN reference directly from
  `describe-service`; operators no longer copy endpoint or secret-ARN values
  into workflow inputs.
- [x] The workflow validates the App Runner service ARN, hostname, and scoped
  secret reference before SAM deployment. It never reads, prints, or injects
  the secret value, and `EnableSchedule` remains `false` by default.
- [ ] AWS schedule enablement, endpoint/token checks, DLQ/alarm inspection, and
  three in-budget scheduled samples remain external operator evidence gates.

## 2026-10-26 authenticated smoke report contract

- [x] PR #571 merged as `57f56431317564c4789bbae0eb4e7bac92bba29e`. Successful
  authenticated smoke reports now include an explicit `outcome=passed` marker;
  failure reports retain `outcome=failed` and redacted diagnostic checks.
- [x] App Runner deployment `40393173889` and authenticated smoke `40394208530`
  passed for the exact SHA. The retained authenticated artifact `12685019035`
  reports `outcome=passed` and 37 completed checks.

## 2026-10-26 authenticated smoke timeout and transient-502 reconciliation

- [x] PR #569 merged as `70af43edcc8ed6af12204586a11039757878ff5c`. The
  authenticated smoke now uses a bounded 20-second default timeout (configurable
  only within 5–30 seconds) and retries timeout/network failures with a fresh
  signal, while authorization and application responses remain fail-fast.
- [x] The first post-deploy smoke completed all workspace-A checks and the first
  workspace-B checks but ended on a transient HTTP 502 at `/api/v2/prompts`.
  The failed artifact is retained as diagnostic evidence (`12681309725`); no
  privacy or tenant assertion was weakened.
- [x] The bounded rerun recovered and passed 37 authenticated checks for the
  exact deployed SHA; authoritative artifact `12683225656` includes both
  workspace read models, conflicting-workspace checks, action-queue denials,
  and revoked-key rejection.

## 2026-10-26 active-claim and lifecycle-evidence reconciliation

- [x] PR #565 merged as `fda5acd9cc9a30d86dccfe9d24a9eec1870696f6`. The
  credentialed key-lifecycle smoke user-agent is release-neutral; it no longer
  presents an old package version as current. The 137-suite release gate and
  hosted Go/web/.NET checks passed.
- [x] PR #566 merged as `fff91da6576987f5d5259801d71b1e41f268a4bc`. Active
  content-release and PDF truth-audit claims now name the published
  `@trackmcp/sdk@0.1.20`, `@trackmcp/cli@0.1.10`, and `trackmcp==0.1.12` train;
  historical release tables remain explicitly historical. The 137-suite gate,
  hosted CI, App Runner deployment `40381106003`, and authenticated smoke
  `40382233180` passed for this exact mainline.
- [ ] This reconciles evidence wording only; it does not close the remaining
  sustained worker-freshness, backup/PITR, credentialed write/lifecycle,
  interoperability, or pilot-owner acceptance gates.

## 2026-10-26 current published package-train smoke

- [x] The current-release smoke artifact executed 34 of 36 bounded checks and
  passed the registry checks for `@trackmcp/sdk@0.1.20`, `@trackmcp/cli@0.1.10`,
  and `trackmcp==0.1.12`, including npm integrity/tarball-origin verification
  and PyPI wheel/sdist digests.
- [x] This evidence is attached to the exact deployed candidate
  `e363c040d608bd211565f904e882e9a13ac3bbdf`; the smoke no longer validates
  historical package versions by default.
- [ ] Two credentialed checks remain intentionally skipped because no pilot key
  was supplied: authenticated key-status and first-ingest/OTLP write smoke.

## 2026-10-26 current release smoke-retry reconciliation

- [x] The production pilot smoke now creates a fresh bounded timeout signal for
  every idempotent GET/HEAD retry. The prior implementation reused an aborted
  signal, making timeout retries ineffective.
- [x] PR #561 merged as `7c9edcda6ec5b313a38287d185d53f956b7d3be7`; hosted
  web/JavaScript, Go, and .NET checks passed.
- [x] App Runner workflow `40374059804` passed the full release gate, image
  binding, rollout, read-only production smoke, runtime identity, and runtime
  safety checks for that exact SHA.
- [ ] This evidence does not close the separate sustained worker-freshness,
  backup/PITR, privacy-acceptance, lifecycle-UAT, interoperability, or
  release-owner gates.

## 2026-10-26 worker-health recovery evidence deployment

- [x] PR #547 merged as `7551e2f017cce2695803b13ce5605eee72d4a9f8` after the
  hosted web/JavaScript, Go, and .NET checks passed. The health monitor now
  includes both scheduled and recovery-dispatch worker samples, preserves the
  run event in its redacted report, and requires the minimum scheduled sample
  count before declaring sustained health.
- [x] App Runner workflow `40349662276` deployed that immutable SHA. Release
  gate, image binding, rollout, read-only production smoke, running-release
  identity, and runtime-safety audit all passed.
- [x] Retained artifacts are `production-smoke-7551e2f017cce2695803b13ce5605eee72d4a9f8`
  (`12663088021`), `runtime-flags-7551e2f017cce2695803b13ce5605eee72d4a9f8`
  (`12662729496`), and `app-runner-host-7551e2f017cce2695803b13ce5605eee72d4a9f8`
  (`12662628779`).
- [ ] This improves observability and recovery evidence; it does not by itself
  close the sustained worker SLO until repeated scheduled samples are healthy.

## 2026-10-26 worker-health event-provenance validation

- [x] Health workflow `40352798759` ran against main `25877da` and uploaded
  redacted artifact `12663714778`. The new report contained eight bounded
  samples: two scheduled and six recovery/manual runs.
- [x] The report explicitly returned `state=warning` with
  `scheduled_samples_not_met`, `worker_failures_observed`,
  `freshness_budget_exceeded`, and `schedule_cadence_gap`; it did not mistake
  recovery samples for sustained scheduled health.
- [ ] The current evidence is a validated warning, not an SLO pass. Keep the
  worker gate open until at least three scheduled samples are within budget and
  no failure/cadence reasons remain.

## 2026-10-26 bounded insight-evidence deployment

- [x] PR #545 merged as `4e77595087bb14ede1fce4fb573322b3f925d572` after the
  hosted web/JavaScript, Go, and .NET checks passed. Insight cards now expose
  bounded eligible volume and threshold metadata rather than presenting an
  unexplained confidence label.
- [x] App Runner workflow `40345910892` deployed that immutable SHA. The
  release gate, image binding, rollout wait, read-only production smoke,
  running-release identity check, and runtime-safety audit all passed.
- [x] Retained artifacts are `production-smoke-4e77595087bb14ede1fce4fb573322b3f925d572`
  (`12662645650`), `runtime-flags-4e77595087bb14ede1fce4fb573322b3f925d572`
  (`12662435761`), and `app-runner-host-4e77595087bb14ede1fce4fb573322b3f925d572`
  (`12663020048`).
- [ ] This is engineering/deployment evidence only. Sustained worker
  freshness, backup/PITR, privacy acceptance, lifecycle/interoperability UAT,
  pilot-owner approval, and the final operator GO/NO-GO remain open.

## 2026-10-26 alert-delivery evidence deployment

- [x] App Runner workflow `40341314542` deployed merged main commit
  `1e6c7144a6e2714df787bc6ed6fbc87f2a447aba`; rollout, production smoke,
  runtime identity, and runtime safety checks passed.
- [x] Retained artifacts are `production-smoke-1e6c7144a6e2714df787bc6ed6fbc87f2a447aba`
  (`12659303738`), `runtime-flags-1e6c7144a6e2714df787bc6ed6fbc87f2a447aba`
  (`12660500729`), and `app-runner-host-1e6c7144a6e2714df787bc6ed6fbc87f2a447aba`
  (`12658999346`).
- [ ] This deployment validates the bounded Evidence UI change only; it does
  not close sustained freshness, backup/PITR, privacy acceptance, lifecycle
  UAT, interoperability, or release-owner gates.

## 2026-10-26 custom-range release deployment

- [x] App Runner workflow `40335675552` successfully deployed and verified
  merged main commit `57281256e5ac1721a075f9b6f075b326530b1258`. The bounded
  release gate, image binding, rollout wait, production smoke, runtime
  identity, and runtime safety audit all passed. The first smoke attempt hit a
  transient direct-origin timeout; the bounded workflow rerun passed all 36
  checks and is the authoritative result.
- [x] Retained artifacts are `production-smoke-57281256e5ac1721a075f9b6f075b326530b1258`
  (`12657756599`), `runtime-flags-57281256e5ac1721a075f9b6f075b326530b1258`
  (`12658121349`), and `app-runner-host-57281256e5ac1721a075f9b6f075b326530b1258`
  (`12658645535`).
- [ ] Deployment and smoke evidence do not close sustained freshness,
  backup/PITR, privacy acceptance, lifecycle UAT, interoperability, or
  release-owner gates.

## 2026-10-26 current deployed baseline reconciliation

- [x] App Runner workflow `40330265695` deployed immutable main commit
  `83131ecb7cd0d6d4f3d71ac9bb015b407386ba5c` successfully after the bounded
  service-readiness preflight. Production smoke, `/api/health` release identity,
  and runtime safety-flag audit all passed.
- [x] Retained artifacts are `production-smoke-83131ecb7cd0d6d4f3d71ac9bb015b407386ba5c`
  (`12653569033`), `runtime-flags-83131ecb7cd0d6d4f3d71ac9bb015b407386ba5c`
  (`12653489115`), and `app-runner-host-83131ecb7cd0d6d4f3d71ac9bb015b407386ba5c`
  (`12653798778`).
- [ ] Deployment success does not close sustained freshness, backup/PITR,
  privacy acceptance, lifecycle UAT, interoperability, or release-owner gates.

## 2026-10-26 authenticated smoke on current deployed baseline

- [x] Authenticated production smoke workflow `40332727179` passed against the
  exact deployed immutable commit `83131ecb7cd0d6d4f3d71ac9bb015b407386ba5c`.
  The workflow verified the release revision before running its read-only
  multi-workspace authentication, tenant-boundary, revoked-key, and health
  checks.
- [x] Redacted evidence artifact `production-auth-smoke-83131ecb7cd0d6d4f3d71ac9bb015b407386ba5c`
  (`12655396002`) is retained by GitHub Actions.
- [ ] This closes current-release authenticated smoke evidence only. It does
  not close sustained freshness, backup/PITR, privacy acceptance, lifecycle
  UAT, interoperability, or release-owner gates.

## 2026-10-26 bounded custom dashboard ranges

- [x] Analytics and Tool Quality now accept an explicit inclusive `from`/`to`
  ISO-date range, bounded to 1–90 days, while preserving the existing 7/30/90
  day presets. Queries apply an exclusive upper bound so a selected end date
  is complete without leaking adjacent-period events.
- [x] The dashboard Custom control now submits the bounded range, preserves it
  in deep links, and keeps the existing privacy, scan-cap, and example-data
  boundaries. Invalid or overlong ranges return a clear 400 response.
- [x] Added integration coverage for accepted seven-day custom ranges and
  rejection of overlong ranges; lint, dashboard contracts, and analytics/tool
  quality integration tests pass.

## 2026-10-26 bounded alert-delivery evidence

- [x] Evidence now exposes a lazy-loaded notification-attempt table for an
  authenticated incident via the existing workspace-scoped delivery endpoint.
  It reports only bounded state, attempt number, HTTP status, and timestamps;
  destination identifiers, secrets, error text, and payloads remain hidden.
- [x] Example incidents never call the authenticated endpoint and show an
  explicit unavailable state. Loading, empty, and unavailable states remain
  visible rather than implying delivery success.
- [x] Lint, dashboard contracts, and the production build pass. This closes
  the UI gap only; it does not claim that a notification was delivered when
  the API has no corresponding attempt.

## 2026-10-26 insight evidence metadata

- [x] Analytics insight records now include bounded confidence, eligible
  volume, and per-rule threshold metadata for error, latency, advertised-vs-
  observed, and workflow-completion signals. The dashboard renders these
  fields beside the neutral observed-signal label.
- [x] Integration coverage verifies the existing action-context contract and
  the full release gate protects the new metadata shape; missing metadata
  remains explicitly “not provided.” No signal is promoted to a confirmed
  incident by this change.

## 2026-10-26 current-main release-gate verification

- [x] Current merged main `c7a36e6b2af66f3389fcf5e46c59574e53c35b43` passed
  the local full release gate: **136 suites**, including accessibility, docs
  navigation, MCP modern-client/protocol, OTLP, privacy, tenant isolation,
  SDK consumer, production-smoke contracts, and refresh-health contracts.
- [x] `npm run lint` passed and `npm run build` completed successfully,
  generating all 177 static pages and the complete API route inventory.
- [ ] These checks confirm source/build integrity only; they do not close the
  external backup/PITR, sustained-freshness, lifecycle-UAT, interoperability,
  privacy-acceptance, or release-owner gates below.

## 2026-10-26 refresh-health recovery remediation

- [x] PR #532 merged the health-triggered recovery dispatch into `main`
  (`e8b3709d2e3402d82d5f54ca1656ea41db5be554`). When the sequence report is
  warning and no worker run is active, the monitor dispatches the worker on
  `main`; an active run causes a safe skip. The worker's lease fencing and
  concurrency group remain the duplicate-work boundary.
- [x] PR #533 merged the follow-up shell-output fix (`dd4ffec664c2dceaf920cfeaec94438b757f78b6`). A live health run
  `40326279012` now renders state, reasons, sample count, and queue lag without
  shell command-substitution errors. Its evidence remained warning because the
  historical sample set had 3 stale runs and 7 cadence breaches.
- [x] The recovery dispatch created worker run `40326311792`, which completed
  successfully. This proves remediation is wired and bounded; it does not
  convert the historical warning into sustained-SLO evidence.
- [x] PR #535 (`037cc231664b1359629cab55f36b6b41b8c4f626`) added a 20-minute
  cooldown based on the latest completed worker run, preventing repeated
  dispatches while historical warning samples remain in the report window.

## 2026-10-26 current merged-baseline deployment reconciliation

- [x] Main merge commit `d338544b535132aa6f1c0cb8fc6174654f9bf28f` is deployed
  and verified by App Runner workflow `40313575422`.
- [x] Deployment artifacts are retained: production smoke
  `production-smoke-d338544b535132aa6f1c0cb8fc6174654f9bf28f`, runtime flags
  `runtime-flags-d338544b535132aa6f1c0cb8fc6174654f9bf28f`, and host
  `app-runner-host-d338544b535132aa6f1c0cb8fc6174654f9bf28f`.
- [x] Authenticated production smoke workflow `40314461586` passed for the
  same SHA and uploaded
  `production-auth-smoke-d338544b535132aa6f1c0cb8fc6174654f9bf28f`.
- [ ] Worker freshness, credentialed mutation lifecycle, ingest/dashboard UAT,
  RLS postflight, backup/PITR, and release-owner approval remain open.

## 2026-10-26 fresh worker-health evidence

- [x] Read-only health workflow `40318183263` completed successfully and
  retained artifact `refresh-worker-health-40318183263` (`12648235538`).
- [x] The report contains 8 samples (minimum 3), 284 total processed rows,
  3 stale runs, 1 historical failure, 7 cadence breaches, and maximum queue
  lag of `13232020 ms` against the `900000 ms` freshness budget.
- [ ] The current state remains `warning` with reasons
  `worker_failures_observed`, `freshness_budget_exceeded`, and
  `schedule_cadence_gap`; this is current evidence that the worker path is
  functional but not within the pilot freshness SLO.

## 2026-10-26 key-lifecycle gate preflight

- [x] Write-gated lifecycle workflow `40318987100` completed successfully.
  Checkout, dependency installation, and the safety preflight all passed.
- [x] The lifecycle mutation step was explicitly skipped because the four
  dedicated disposable lifecycle secrets are not configured; no key was
  created, rotated, or revoked and no production mutation occurred.
- [ ] Key create/rotate/revoke remains an external credential gate. The
  successful workflow is preflight evidence only, not lifecycle UAT.

## 2026-10-26 disposable first-ingest production UAT

- [x] The guarded first-ingest workflow `40316460050` sent exactly one bounded
  metadata-only event through `https://app.trackmcp.com` using the configured
  disposable connection key and received the expected accepted-ingest result.
- [x] The follow-up key-status check returned HTTP 200 with
  `accepted_telemetry=true`; redacted artifact `12647117310`
  (`production-ingest-b61aa69459102bdf7a0bd11413c983e03233f351`) is retained.
- [x] This closes the transport-acceptance/first-ingest UAT gate. It does not
  claim CLI activation, business-workflow completion, key create/rotate/revoke,
  dashboard mutation, or durable worker freshness.

## 2026-10-26 authenticated dashboard browser UAT

- [x] The authenticated production dashboard was inspected across Overview,
  The journey, What they're doing, Did it work, What's broken, Resources &
  prompts, Who's using it, Evidence, and Setup. Every navigation control
  reached the intended view and rendered a titled, data-bound surface.
- [x] Setup exposed the TypeScript/Python/Go/.NET connection paths, the
  OpenTelemetry guide CTA, scoped-key controls, resolver documentation, and
  privacy/data-control disclosures. The page clearly separated telemetry
  verification from unresolved identity and did not present labels as customer
  identity or deployment health.
- [x] Dashboard surfaces preserved the evidence boundary: insufficient volume
  remained `N/A`/insufficient data, synthetic regression rows were labeled test
  evidence, unknown outcomes stayed unknown, and resolver-linked account counts
  remained zero when no verified resolver identity was supplied.
- [x] Resources/prompts and Evidence views rendered bounded method/hash/session
  evidence without raw resource contents, prompt arguments, or payloads. The
  browser UAT was read-only; no key, workspace, incident, or telemetry mutation
  was performed.
- [ ] This validates navigation and privacy-safe presentation only; it does not
  close write-gated key lifecycle, worker freshness, or release-owner gates.

## 2026-10-26 merged-baseline deployment reconciliation

- [x] Main merge commit `6582c90292fc817696110af32f08eb3d73e3e6b2` is deployed
  and verified by App Runner workflow `40311703574`.
- [x] Deployment artifacts are retained: production smoke
  `production-smoke-6582c90292fc817696110af32f08eb3d73e3e6b2`, runtime flags
  `runtime-flags-6582c90292fc817696110af32f08eb3d73e3e6b2`, and host
  `app-runner-host-6582c90292fc817696110af32f08eb3d73e3e6b2`.
- [x] Authenticated production smoke workflow `40312678592` passed for the
  same SHA and uploaded
  `production-auth-smoke-6582c90292fc817696110af32f08eb3d73e3e6b2`.
- [ ] Worker freshness, credentialed mutation lifecycle, ingest/dashboard UAT,
  RLS postflight, backup/PITR, and release-owner approval remain open.

## 2026-10-26 current mainline deployment reconciliation

- [x] Main commit `4e0f5f017cae40524ff95eb28f2b394a16394c81` is deployed and
  verified by App Runner workflow `40309832613`.
- [x] Deployment artifacts are retained: production smoke
  `production-smoke-4e0f5f017cae40524ff95eb28f2b394a16394c81`, runtime flags
  `runtime-flags-4e0f5f017cae40524ff95eb28f2b394a16394c81`, and host
  `app-runner-host-4e0f5f017cae40524ff95eb28f2b394a16394c81`.
- [x] Authenticated production smoke workflow `40310764833` passed for the
  same SHA and uploaded `production-auth-smoke-4e0f5f017cae40524ff95eb28f2b394a16394c81`.
- [ ] Worker freshness, credentialed mutation lifecycle, ingest/dashboard UAT,
  RLS postflight, backup/PITR, and release-owner approval remain open.

## 2026-10-26 latest deployment and authenticated smoke checkpoint

- [x] App Runner workflow `40307943718` deployed immutable main commit
  `084a8e4d0165231f9998441c0e9d2611771a937d` successfully. The release gate,
  image binding, rollout/readiness, and runtime identity checks passed.
- [x] Deployment artifacts are retained: production smoke
  `production-smoke-084a8e4d0165231f9998441c0e9d2611771a937d`, runtime flags
  `runtime-flags-084a8e4d0165231f9998441c0e9d2611771a937d`, and host
  `app-runner-host-084a8e4d0165231f9998441c0e9d2611771a937d`.
- [x] Authenticated production smoke workflow `40308933496` passed for the
  same SHA and uploaded the redacted artifact
  `production-auth-smoke-084a8e4d0165231f9998441c0e9d2611771a937d`.
- [ ] Worker freshness, credentialed mutation lifecycle, ingest/dashboard UAT,
  RLS postflight, backup/PITR, and release-owner approval remain open.

## 2026-10-26 latest deployment reconciliation

- [x] App Runner workflow `40306329673` deployed immutable main commit
  `c5168990486d3ab021ac44806ffcf9fcac155452` successfully. The release gate,
  image binding, rollout/readiness, and runtime identity checks all passed.
- [x] The deployment uploaded production smoke artifact
  `production-smoke-c5168990486d3ab021ac44806ffcf9fcac155452`, runtime-flags
  artifact `runtime-flags-c5168990486d3ab021ac44806ffcf9fcac155452`, and host
  artifact `app-runner-host-c5168990486d3ab021ac44806ffcf9fcac155452`.
- [ ] This is deployment evidence only; the worker freshness warning,
  credentialed mutation lifecycle, ingest/dashboard UAT, RLS postflight,
  backup/PITR, and release-owner gates remain open.

## 2026-10-26 latest production baseline checkpoint

- [x] App Runner workflow `40304415330` deployed immutable main commit
  `91ae22ace4f424434559876cc0655b87f66358b8` successfully. The deployment
  passed its release gate, image binding, rollout/readiness, and runtime
  identity checks.
- [x] Authenticated production smoke workflow `40305404773` completed
  successfully for the same deployed SHA and uploaded the redacted artifact
  `production-auth-smoke-91ae22ace4f424434559876cc0655b87f66358b8`.
- [ ] This confirms the current deployed baseline and read-only authenticated
  scope only; worker freshness, key mutation lifecycle, ingest UAT, dashboard
  mutation, RLS postflight, and final pilot-owner gates remain open.

## 2026-10-26 credentialed read-only scope UAT checkpoint

- [x] The guarded local production smoke passed all 37 read-only checks against
  `https://app.trackmcp.com` using two operator-supplied workspace fixtures and
  one revoked-key fixture. It verified both key-status responses, resistance to
  conflicting workspace query parameters, all 12 Founder OS v2 read models,
  the legacy analytics/tool-quality/traces surfaces, API-key Action Queue
  denials, and revoked-key rejection.
- [x] The smoke recursively inspected response keys for forbidden credential,
  authorization, email, prompt-argument, and resource-content fields. The
  report contained only labels, status codes, boolean scope/privacy markers,
  and caveats; no keys, workspace IDs, response bodies, or authorization data
  were written.
- [ ] This closes current production read-only tenant-scope evidence only. It
  does not close key create/rotate/revoke, ingest, dashboard mutation, RLS
  postflight, cross-transport traffic, or worker-freshness gates.

## 2026-10-26 reference-handoff deployment and freshness checkpoint

- [x] PR #515 merged as `e395566642351064ec889382faff75eeb6dc5920` after the
  hosted web/JavaScript, Go, and .NET checks passed. App Runner workflow
  `40302484936` completed successfully for the same immutable SHA; production
  smoke artifact `12641347456`, runtime-flags artifact `12641511404`, and host
  artifact `12642195140` were uploaded.
- [x] The deployed runtime includes the REST API, configuration, MCP protocol,
  and Authentication/OAuth documentation handoffs. Their contracts passed,
  the 177-route build passed, and the full 136-suite release gate passed
  locally and in hosted CI.
- [x] Read-only refresh-health workflow `40303459268` completed successfully
  and uploaded `refresh-worker-health-40303459268`. The report contained 8
  samples, 3 stale runs, 1 historical failure, 7 cadence breaches, and a
  maximum queue lag of `13232020 ms` versus the `900000 ms` pilot budget.
- [ ] The health report is an explicit `warning` with reasons
  `worker_failures_observed`, `freshness_budget_exceeded`, and
  `schedule_cadence_gap`; sustained worker freshness remains open. This
  evidence must not be converted into a pilot-ready claim.

## 2026-10-26 complete documentation-reference handoff checkpoint

- [x] REST API, configuration, MCP protocol, and authentication guides now
  expose the same direct Dashboard → Setup handoff already available in the
  SDK guides. Each reference page also links to the most relevant next
  integration guide, with pointer and keyboard-focus affordances.
- [x] Documentation navigation coverage now asserts all SDK, integration, and
  reference handoffs. The focused docs contract passed 7 tests, lint passed,
  the 177-route production build passed, and the full release gate passed 136
  suites locally.
- [x] PR #514 merged as `fdf8e1c0ea189eca55e271b175bb9f0d9d1361bb` after the
  hosted web/JavaScript, Go, and .NET checks passed. App Runner workflow
  `40300598145` completed successfully for the same immutable SHA; production
  smoke artifact `12639529526`, runtime-flags artifact `12640422617`, and host
  artifact `12640622041` were uploaded.
- [ ] This closes documentation handoff coverage only. Pilot-owner approval,
  backup/PITR, privacy-acceptance, credentialed lifecycle/UAT, and sustained
  worker-freshness gates remain open and are not inferred from this deployment.

## 2026-10-26 refresh-worker sequence monitor rerun

- [x] Read-only monitor workflow `40282559365` completed successfully and
  collected eight bounded scheduled-worker summaries. It classified the
  sequence as `warning`, with 3 stale runs, 1 historical worker failure, 7
  cadence breaches, and maximum queue lag `13232020 ms` against the
  `900000 ms` pilot freshness budget. The sequence processed 284 jobs in the
  retained samples.
- [ ] Sustained worker freshness SLO remains open. This monitor evidence is
  intentionally not converted into a healthy or pilot-ready claim.

## 2026-10-26 current-release authenticated scope smoke

- [x] Workflow `40280160295` ran against `https://app.trackmcp.com` with the
  deployed release SHA `be9638965383841ee7579ae9155c0162bb626495` and completed
  successfully. Its redacted artifact
  `production-auth-smoke-be9638965383841ee7579ae9155c0162bb626495` contains 37
  checks covering two workspace key-status responses, conflicting-workspace
  resistance, all Founder OS v2 and legacy analytics read models, API-key Action
  Queue denials, and revoked-key rejection.
- [x] The artifact contains no keys, workspace IDs, response bodies, or event
  payloads. This closes current-release read-only tenant-scope evidence; ingest,
  key lifecycle mutation, dashboard mutation, and worker-SLO evidence remain
  separate gates.

## 2026-10-26 current-release first-ingest smoke

- [x] Guarded workflow `40281259523` completed successfully after one
  transient origin `503` on its initial attempt and a failed-job rerun. The
  successful redacted artifact `production-ingest-2565241f2e82992555979961ad9f3af6cfd073a5`
  recorded HTTP 200 with exactly one bounded metadata-only event accepted and
  a subsequent HTTP 200 key-status response with `accepted_telemetry=true`.
- [x] The artifact contains no key, event ID, workspace ID, response body, or
  authorization material. This closes current-release transport acceptance and
  first-ingest milestone evidence; it does not claim business-workflow
  completion, CLI activation, or key rotation/revocation.

## 2026-10-26 current key-lifecycle preflight

- [x] Guarded workflow `40282004222` completed successfully through its
  preflight and correctly skipped all mutations because the repository is
  missing `TRACKMCP_LIFECYCLE_COOKIE`, `TRACKMCP_LIFECYCLE_WORKSPACE_ID`,
  `TRACKMCP_LIFECYCLE_KEY_ID`, and `TRACKMCP_LIFECYCLE_KEY`.
- [ ] Disposable create/use/rotate/revoke execution remains an external
  operator-secret gate. No production key was created, rotated, revoked, or
  written to artifacts by this run.

## 2026-10-26 cross-language capability deployment

- [x] The deployment evidence reconciliation was squash-merged to `main` as
  `436fea266fd68247070926a1bf49241b13f6293f` in PR #495. This is a
  documentation-only merge; the deployed application remains the exact
  `be9638965383841ee7579ae9155c0162bb626495` runtime recorded below.

- [x] App Runner workflow `40277566836` deployed merged cross-language
  capability metadata commit `be9638965383841ee7579ae9155c0162bb626495`.
  The rollout, immutable runtime identity, and direct-origin read-only smoke
  all completed successfully.
- [x] The redacted production smoke recorded 34 of 36 checks executed, with
  the two credentialed checks intentionally skipped because no production key
  was supplied. Image digest:
  `sha256:d5690f12b753039d71c40ac4b91e274a415db16b9c8f8a7549501ba051e71e61`.
  Runtime flags were `rate_limit_mode=supabase` and `fact_writes=false`.
- [ ] Credentialed cross-language roots/logging traffic UAT remains open; the
  deployment proves source/runtime identity and public boundaries, not customer
  traffic observation.

## 2026-10-26 roots/logging parity deployment

- [x] App Runner deployment workflow `40275821152` deployed merged SDK parity
  commit `4821843345aa19c2520f302fc03be27153326d14` successfully. The
  redacted direct-origin smoke executed 34 of 36 checks and verified the
  immutable runtime identity, public docs, security headers, claim boundaries,
  registry metadata, and unauthenticated API boundaries.
- [x] The deployment artifact recorded image digest
  `sha256:0443fab8186a887382ce8fa45d0dec003620e98b7b78b0d2f919ce67247b352c`.
  Two credentialed checks were intentionally skipped because no production key
  was supplied.
- [ ] Credentialed roots/logging transport UAT remains open; local capability
  fixtures and deployed source do not prove customer traffic observed those
  protocol families.

## 2026-10-26 merged-main deployment verification

- [x] Manual deployment workflow `40272787491` deployed immutable main
  `a27dd42540218ea7f8610a563a4770059f7b72d0` to App Runner and completed
  successfully. The workflow passed the release gate, image digest binding,
  App Runner rollout/readiness, and runtime identity check.
- [x] The redacted production smoke artifact
  `production-smoke-a27dd42540218ea7f8610a563a4770059f7b72d0` records 34 of
  36 checks executed successfully against the direct App Runner origin. It
  verified the public docs/routes, security headers, immutable `release_sha`,
  public claim boundaries, sitemap, registry metadata, and unauthenticated
  authorization boundaries. Two credentialed checks were intentionally skipped
  because no production key was supplied.
- [x] The deployed image digest was recorded as
  `sha256:4cd908fa256f82c93259b3b8c0e81a59be9f43d1c7903c913eaaa66b89aeb0ab`.
  Runtime flags reported `TRACKMCP_RATE_LIMIT_MODE=supabase` and
  `TRACKMCP_ENABLE_FACT_WRITES=false`.
- [ ] Credentialed CLI activation, key rotation/revocation, authenticated
  dashboard UAT, and sustained worker freshness remain separate open gates;
  this deployment evidence does not claim them complete.

## 2026-10-26 cross-language SDK roots/logging parity checkpoint

- [x] TypeScript, Python, Go, and .NET SDK surfaces now classify `roots/*` and
  `logging/*` protocol methods as bounded metadata-only families. Python now
  avoids its generic response payload path for these methods; all four SDKs
  omit root paths, log levels/messages, and response bodies.
- [x] Added regression coverage for family classification and privacy behavior;
  TypeScript SDK tests passed 98/98 and Python client tests passed 30/30.
  The complete web release gate also passed locally.
- [x] The coordinated SDK train was published by workflow `40271909727` after
  the registry preflight and provenance steps. Go and .NET runtime checks are
  green in hosted CI; authenticated production transport UAT
  remains an external evidence gate.

## 2026-10-26 Python wrapper roots/logging privacy checkpoint

- [x] Closed the legacy `with_trackmcp` wrapper fall-through that could have
  serialized `roots/list` or `logging/setLevel` response values. Both the
  official middleware and wrapper now use the same bounded protocol metadata
  event for these families, including failed calls.
- [x] Python SDK tests passed 34/34 with a wrapper-level regression asserting
  that root URIs and log levels are absent from queued telemetry.
- [ ] Cross-transport authenticated production UAT remains an external gate;
  coordinated package publication is closed by workflow `40271909727`.

## 2026-10-26 roots and logging protocol-family coverage

- [x] Added bounded `roots` and `logging` protocol families to semantic
  classification, explicit capability-name mapping, durable-fact analytics,
  and the authenticated v2 protocol-activity projection.
- [x] Added privacy-safe route fixtures and semantic tests. Root paths, log
  messages, and arbitrary level payloads remain outside the product boundary.
- [x] Updated the protocol matrix and public protocol guide to keep these
  families visibly partial until runtime fixtures and authenticated production
  evidence exist; observed traffic is not treated as capability support.

## 2026-10-26 roots/logging capability-advertisement parity

- [x] Added TypeScript and Python initialize-response fixtures proving that
  advertised `roots` and `logging` capabilities are recorded as bounded,
  sorted capability names only; capability option values, root URIs, log
  levels, and arbitrary payload fields remain outside telemetry.
- [x] Python now projects the same bounded `capability_names` metadata as the
  TypeScript adapter. Focused SDK tests, Python client tests, the protocol
  matrix contract, and the complete 136-suite release gate passed.
- [ ] Authenticated production UAT remains required before claiming observed
  roots or logging availability in customer-facing readiness evidence.

## 2026-10-26 first-ingest UAT automation

- [x] Added a manually dispatched, trusted-host-only first-ingest smoke that
  sends exactly one bounded metadata-only event with an explicitly supplied
  disposable connection key and verifies the authenticated `accepted_telemetry`
  milestone through key status.
- [x] Added redacted-report, confirmation-token, secret-gated workflow, and
  contract coverage. The workflow never runs automatically and never writes
  credentials, event bodies, workspace identifiers, or response payloads to
  artifacts.
- [x] A local operator run used an existing disposable scoped test key against
  `https://app.trackmcp.com` at `2026-10-26T05:05:09Z`. The bounded event was
  accepted with HTTP 200 and key-status returned HTTP 200 with
  `accepted_telemetry=true`. The redacted report was written to
  `/tmp/trackmcp-production-ingest-smoke-local.json`; no key, workspace ID,
  event body, or response body was retained.
- [x] GitHub workflow `40272543094` then ran against the same trusted origin
  using the encrypted repository secret and completed successfully. Its redacted
  artifact `production-ingest-a96a0b8f90ea65dab414a6473ab3969d7f35ebbe` records
  the same two HTTP 200 checks and contains no key, workspace ID, event body, or
  response body. This closes the first-ingest workflow evidence gate.
- [ ] First-ingest acceptance still does not prove CLI activation, dashboard
  read-model freshness, or business-workflow completion.

## 2026-10-26 first-ingest UAT automation

- [x] Added a manually dispatched, trusted-host-only first-ingest smoke that
  sends exactly one bounded metadata-only event with an explicitly supplied
  disposable connection key and verifies the authenticated `accepted_telemetry`
  milestone through key status.
- [x] Added redacted-report, confirmation-token, secret-gated workflow, and
  contract coverage. The workflow never runs automatically and never writes
  credentials, event bodies, workspace identifiers, or response payloads to
  artifacts.
- [ ] Production evidence remains open until `TRACKMCP_INGEST_SMOKE_KEY` is
  configured and the manual smoke completes against the deployed origin.

## 2026-10-27 API-key last-use production postflight

- [x] Read-only production SQL inspection confirmed the additive
  `trackmcp_api_keys.last_used_at` migration is present. The metadata summary
  contained 75 key rows, 3 rows with a recorded accepted use, and latest use
  at `2026-10-27 11:47:09 UTC`. The query selected counts/timestamp only and
  did not read key material, workspace identifiers, or event payloads.
- [x] This closes schema/runtime evidence for the dashboard's bounded last-use
  indicator. It does not close the separate first-ingest workflow, backup,
  privacy-acceptance, or final pilot GO gates.
- [x] The same read-only postflight confirmed `trackmcp_api_keys` has
  `relrowsecurity=true`, `relforcerowsecurity=false`, and zero browser-role
  policies. This preserves the service-role-only access boundary; no row data
  or secret material was selected.

## 2026-10-27 Supabase recovery-posture inspection

- [x] Signed-in production provider inspection confirmed Scheduled Backups
  explicitly reports that the Free Plan does not include project backups.
  Point-in-Time Recovery likewise reports that it is a Pro-plan add-on. No
  scheduled restore point, PITR window, or completed restoration rehearsal is
  available on the current tier.
- [ ] Queue item `157` remains open as an infrastructure-owner decision: the
  pilot must either fund/configure a reviewed backup and restoration posture or
  explicitly accept this limitation with an owner and recovery plan.

## 2026-10-26 final local release-gate rerun

- [x] The current main checkout passed the complete `npm run
  test:release-gate` with 134 suites passing. The gate includes accessibility
  pointer affordances, docs navigation/version parity, tenant isolation,
  Founder OS v2 read models, OTLP JSON/protobuf, transport observers, package
  consumer tests, key/device flows, worker health, and release workflow
  contracts.
- [x] The AWS IAM console visibly confirms the resource-scoped policy
  `TrackMCPEnableDistributedRateLimit` is created and attached to
  `GitHubActionsDeployRole`. This is deployment plumbing evidence only; it is
  not a substitute for production lifecycle secrets or sustained SLO evidence.
- [x] Disposable production first-ingest transport evidence now exists from
  the local trusted-host smoke: one metadata-only event was accepted and the
  key-status milestone was observed. This is narrower than the workflow and
  full activation/dashboard UAT.
- [x] The GitHub workflow secret path is now verified by workflow `40272543094`
  and its redacted artifact.
- [ ] CLI activation, key lifecycle, and authenticated dashboard/UAT evidence
  remain open; no key was written to the repository or ledger.

## 2026-10-26 refresh-worker freshness alerting

- [x] The scheduled refresh workflow now writes a bounded `freshness_alert`
  (`warning` when queue lag exceeds the 15-minute pilot budget, otherwise
  `none`) into its redacted summary and publishes a GitHub step summary with
  freshness, lag, processed, and failed counts. Stale work emits a visible
  workflow warning without turning a safely drainable run into a false worker
  failure.
- [x] The workflow contract test covers the alert field, step summary, and
  warning path. Lint, the 177-route production build, and the full 134-suite
  release gate passed locally.
- [ ] Repeated scheduled runs within the freshness budget are still required
  before claiming a sustained production SLO; alerting implementation does not
  substitute for that operational evidence.

Post-merge worker run `40264019728` on `1ee7e3e` completed successfully and
processed 8 jobs with 8 successes, zero retryable/failed results, and no
timeouts. Its redacted artifact reported `max_queue_lag_ms=1522126`,
`freshness_slo=stale`, and `freshness_alert=warning`, confirming the new alert
path is exercised in production. The measured lag is still outside the
15-minute pilot budget, so the sustained freshness gate remains open.

## 2026-10-26 refresh-worker sequence monitor

- [x] Added a read-only scheduled health monitor that downloads only the
  existing redacted worker artifacts, evaluates up to eight recent scheduled
  runs, requires three samples before claiming health, and reports bounded
  cadence/freshness/failure reasons. It never calls the worker endpoint and
  never reads the refresh secret.
- [x] Added contract and fixture coverage for insufficient data, healthy
  repeated runs, stale/failure/cadence warnings, artifact bounds, and the
  warning/step-summary workflow path. The monitor intentionally warns rather
  than turning insufficient or stale evidence into a false product outage.
- [ ] The monitor is now capable of proving a sustained SLO, but that proof
  still requires three subsequent scheduled runs with in-budget observations.

The first real monitor run `40266407743` completed successfully against main
`59b7c1435358fbd6c00dce5bcb338089af49c310`. It collected eight scheduled
artifacts and correctly classified the sequence as `warning`: one historical
worker failure, two stale freshness samples, seven cadence gaps, and a maximum
queue lag of `13232020 ms`. This is now stronger operational evidence that the
worker is being observed, while also confirming the sustained SLO is not yet
met.

## 2026-10-26 release-train reconciliation

The historical package-policy checkpoints below intentionally preserve their
original snapshots. The current release truth is the coordinated train from PR
#463: `@trackmcp/sdk@0.1.18`, `@trackmcp/cli@0.1.9`, and `trackmcp==0.1.11`
were published and registry-verified with immutable checksums. No additional
package publication is required for the refresh-alert or ledger-only changes.

## 2026-10-26 cross-language transport reconnect observer

PR #434 (`27722fdd91f9c3afbf5026308c39d8ca13edea07`) adds bounded
caller-observed `session_reconnected` lifecycle evidence to the Go and .NET
SDKs. The signal is transport-labeled only when the caller verifies the label,
rejects unknown labels, clamps duration, and never accepts payloads, URLs,
headers, exception text, replay, or delivery claims. Hosted Go/.NET/web run
`40240971745` passed; local release gate, lint, and the 177-route build passed.
This improves cross-language observer parity but does not close
transport-owned reconnect policy or production disconnect UAT.
Owner: Codex engineering execution
Pilot target: 100 customers

## 2026-10-26 authenticated production scope smoke

- [x] Authenticated production workflow `40260222918` ran against
  `https://trackmcp.com` at immutable release SHA
  `c49217d91a4e36703e62cbf6eec73b7392f29222`. Two disposable workspace keys
  returned HTTP 200 from key-status and every Founder OS v2 and legacy
  analytics read model returned its authenticated workspace envelope.
  Conflicting workspace query parameters were ignored; API-key Action Queue
  mutations returned HTTP 403; the revoked-key check returned HTTP 401. The
  redacted workflow artifact contains 37 checks and no keys, workspace IDs, or
  response bodies.
- [ ] This closes the read-only authenticated scope/tenant-isolation smoke, but
  does not claim first-ingest, CLI activation, key lifecycle, worker,
  rollback, or load/SLO evidence. Those gates remain separate.

## 2026-10-26 key-lifecycle workflow readiness

- [x] Write-gated workflow `40261231124` reached terminal success and evaluated
  its safety preflight.
- [ ] The disposable rotation/revocation smoke was intentionally skipped
  because GitHub lacks `TRACKMCP_LIFECYCLE_COOKIE`,
  `TRACKMCP_LIFECYCLE_WORKSPACE_ID`, `TRACKMCP_LIFECYCLE_KEY_ID`, and
  `TRACKMCP_LIFECYCLE_KEY`. No production mutation occurred. This remains an
  operator-secret gate, not evidence of lifecycle completion.

## 2026-10-26 refresh-worker backlog observation

- [x] Refresh workflow `40261716029` ran five concurrent bounded batches and
  processed 28 jobs: 28 succeeded, 0 retryable, 0 failed, 0 timeouts, and
  maximum attempt count 1. The redacted artifact measured
  `max_queue_lag_ms=6058024` (about 101 minutes), so the 15-minute freshness
  budget was correctly classified as `stale`.
- [x] A second bounded run `40261789193` immediately afterward processed 0
  jobs and observed `freshness_slo=no_backlog_observed`. This demonstrates the
  first result was a drainable backlog rather than a persistent worker failure;
  sustained cadence evidence and alerting thresholds remain open.

This ledger is the operational source of truth for the autonomous readiness goal. It is updated when work is implemented, verified, submitted for review, merged, deployed, or found to be incomplete. A checked item means that the stated evidence exists; it does not mean that an adjacent item is complete.

## 2026-10-26 refresh-worker freshness observations

The merged freshness-classification workflow was exercised in run
`40240145632` against main commit `3d554015f16384df86d1caef33648c8b30576676`.
It processed 4 jobs with 4 successes, zero retries/failures/timeouts, and
observed `max_queue_lag_ms=654339` (about 10.9 minutes). The redacted artifact
now records `freshness_budget_ms=900000` and `freshness_slo=within_budget`.
This is a within-budget scheduled observation, not proof of a sustained SLO;
the ledger continues to require repeated scheduled evidence.

Three serialized worker runs completed successfully against the current
identity-verified service. Run `40238996179` processed 16 jobs with 16
successes, zero retryable/failed results, no timeout, and a maximum queue lag
of `3,269,482 ms` (about 54.5 minutes). Follow-up runs `40239039859` and
`40239080954` each completed five bounded batches with zero queued work,
zero retryable/failed results, no timeout, and `max_queue_lag_ms=0`. This
proves safe drain and recovery to an empty observed queue, but only the first
observation is a non-empty backlog sample; continuous scheduled freshness SLO
remains open until repeated scheduled observations are within the pilot target.

## 2026-10-26 distributed-rate-limit reconciliation

Distributed multi-instance rate limiting is now enabled for the verified pilot
service. The guarded workflow completed after a resource-scoped IAM policy was
applied, and its postflight verified `TRACKMCP_RATE_LIMIT_MODE=supabase` live.
The supported fallback remains process-local when distributed mode is unset or
unavailable; neither mode is presented as stronger than its evidence.

PR #405 recorded the final IAM shape and live workflow evidence. The later
readiness-ledger reconciliations merged through the terminal PR flow; hosted
checks passed and the current checkout passed lint, the 176-route production
build, and the complete 134-suite release gate. Immutable deployed SHAs remain
in the release record, while this operational ledger stays branch-relative.
These checks do not close the remaining backup/restore and release-owner
decision gates.

The credentialless production pilot smoke was rerun on 2026-10-25 and passed
all 35 checks. A subsequent authenticated read-only invocation using the
ignored disposable smoke inputs passed **36 checks**, including unauthenticated
and revoked-key rejection plus accepted key-status scope; its redacted report
is `/tmp/trackmcp-production-smoke-auth-current.json`. The run had
`write_enabled=false`, so no key or write mutation was attempted. A transient
network failure on the first invocation is retained in the handoff ledger as a
recovered observation, not as a passing result.

## Current status

| Area | Status | Evidence / next gate |
| --- | --- | --- |
| Founder OS specification audit | In progress | PDF/DOCX requirements extracted; tab/data contract reconciliation continues; MCP tester and authenticated production smoke now cover the bounded resource-template/read-model contract |
| Tab 1 — Who's using it | Implemented; authenticated smoke verified | Live and example read models, privacy caveats, account-unavailable state; authenticated production smoke run `40169807874` passed against the deployed release. |
| Tab 2 — What they're doing | Implemented; authenticated smoke verified | Leaderboard, adoption, trend, reliability, detail, descriptions; authenticated production smoke run `40169807874` passed against the deployed release. |
| Tab 3 — Resources & Prompts | Implemented and production-verified | Live dashboard verified bounded resource/prompt methods, explicit interaction outcomes, hash-only entities, durable-read counts, and no raw contents/arguments; template discovery remains separately bounded and no-expansion |
| Tab 4 — Journey | Implemented and production-verified | Live dashboard verified bounded interactions, no invented multi-step paths, explicit retry/input boundaries, no abandonment inference, task-state caveats, and cross-server correlation limits |
| Tab 5 — Did it work | Implemented and production-verified | Live dashboard renders bounded outcome evidence, explicit `N/A` completion when no workflow terminal exists, zero invented task states, and the minimum-volume/correlation caveats |
| Tab 6 — What's broken | Implemented and production-verified with synthetic evidence labeled | Live dashboard renders bounded reliability incidents, separates critical from insufficient-data rows, and labels all retained canary rows as synthetic test evidence rather than customer failures |
| Example/live data parity | Merged and deployed | PR #57 merged; all Founder OS read models now have bounded example fixtures |
| Privacy and tenant isolation | Verified locally | Privacy review, tenant isolation, security headers, accessibility contracts pass |
| CI/CD deployment | Verified | PRs #58–#61 repaired the release gate, ECR digest verification, opaque App Runner IDs, and hostname normalization; PRs #64–#65 added and rendered safe MCP resource-template discovery; PR #67 routes scheduled cleanup through App Runner using AWS OIDC; PR #69 adds authenticated Founder OS read-model smoke coverage; PR #80 adds a SHA-only `deploy_ref` path for rollback rehearsal; PR #308 adds Python runtime privacy smoke parity; PRs #310–#311 bind authenticated UAT to an immutable SHA and trusted production host |
| Production deployment | Verified for current release | App Runner run `40131685736` deployed merged main `aecbe2e80ca237cb2a61340c7199f069587bdb39`; restoration run `40170901810` re-deployed the same immutable application revision after rollback rehearsal and passed release gate, image-digest, readiness, HTTPS/read-only smoke, runtime-safety, and evidence upload |
| Bounded production load | Passed at pilot budget | Direct App Runner run on 2026-10-20: 120 requests at concurrency 8 across 9 authenticated read models plus ingest, 120/120 successful, zero errors/timeouts, tenant isolation passed, p95 2.11s against a 3s pilot budget; two disposable workspaces were deleted and verified absent |
| Refresh worker | Five-slice transport and freshness checkpoint verified; three serialized recovery runs passed after the transient failure, while continuous scheduled SLO monitoring remains open | PRs #109, #111, #112, #114, #123–#130 are merged. Trusted-main run `39494080043` processed five bounded slices (`39`, `37`, `42`, `38`, `39`) with zero retryable/failed results; postflight observed `0` queued, `0` running, `0` retryable, and no oldest queued job. Scheduled run `40169356835` failed with five unparseable responses and no processed work; recovery runs `40171850037`, `40171999599`, and `40172003995` on current main all completed successfully. Treat the failure as a recovered transient availability signal, keep scheduled monitoring open, and do not claim a continuous SLO from manual dispatches alone. |
| Supabase production schema | Additive pilot migration applied | `trackmcp_catalog_entity_reads` was missing in production; the reviewed additive migration was applied, then verified present with RLS enabled and anon/authenticated `SELECT` denied |

### Progress calculation

The readiness percentage is based on 10 gates, not lines of code:

1. Requirements and claims reconciled
2. Tab 1 complete and verified
3. Tab 2 complete and verified
4. Tabs 3–6 complete and verified
5. Example/live data parity
6. Ingestion and analytics correctness
7. Privacy, tenant isolation, and security
8. CI/CD and deployment
9. Production smoke/load/rollback evidence
10. Pilot operations and documentation

Engineering evidence is complete for the deployed application path, bounded load/rollback, five-slice refresh checkpoint, all six Founder OS tabs, privacy/retention boundaries, and the current release record. The pilot is **not marked ready by percentage**: credentialed UAT, migration/rollback ownership, repeated worker SLO observations, and explicitly partial protocol interoperability remain release-owner gates. Distributed-rate-limit IAM is now resolved and live in the production App Runner configuration, verified by guarded workflow `40220255833`. Supabase usage is monitored operationally; no current overage is inferred from this ledger, and quota headroom is not silently treated as a completed pilot gate.

### 2026-10-28 MRTR linkage parity checkpoint

- The TypeScript SDK now projects explicit MRTR `requestState` and `interactionId`
  values as one-way SHA-256 metadata and preserves only bounded retry event IDs
  on Node protocol/tool responses. No request, response, or user-entered value
  is retained by the new projection.
- The `TrackMCPClientAdapter` and `withTrackMCP` wrapper share this boundary;
  privacy/size-bound assertions and the real wrapper fixture pass in the SDK
  suite (**106/106**).
- This is a source-level Node observer improvement only. The deployed runtime
  remains the previously recorded immutable App Runner release, and the pilot
  stays HOLD for cross-language/all-transport MRTR lifecycle evidence,
  customer-owned endpoint UAT, OAuth/external gates, recovery posture, and
  release-owner acceptance.

### 2026-10-28 cross-language MRTR exporter checkpoint

- Python, Go, and .NET response helpers now emit the same bounded MRTR linkage
  contract as the TypeScript SDK: SHA-256 request-state/interaction hashes and
  an allowlisted retry event ID, with no raw request, response, or input value.
- Python's native suite passes **40/40**. Go and .NET remain hosted-toolchain
  evidence; local execution is unavailable because those runtimes are not
  installed in this workspace.
- The pilot remains HOLD for hosted cross-language confirmation, explicit
  lifecycle fixtures across every transport, customer-owned endpoint UAT, and
  the other external release gates. No deployment or package publication is
  claimed by this source-only milestone.

The distributed-rate-limit workflow was subsequently rerun after the
resource-scoped IAM policy was applied. Run `40220255833` completed the
App Runner configuration update and postflight verification, and the
distributed mode is now claimed only for the verified production service. The
policy grants `apprunner:UpdateService` on that service and `iam:PassRole` on
the existing App Runner ECR access role; no wildcard permissions were added.

## 2026-10-24 authenticated dashboard UAT checkpoint

- [x] A direct authenticated browser inspection of `app.trackmcp.com/dashboard`
  completed for the pilot account without recording credentials, workspace IDs,
  or key values. Navigation reached Overview, Who's using it, What they're
  doing, Resources & Prompts, Journey, Did it work, What's broken, Evidence,
  and Setup; each surface rendered its intended heading/state and updated the
  dashboard URL.
- [x] Setup UAT showed the authenticated workspace envelope, first-event
  evidence, active connection-key scope, TypeScript/Python/Go/.NET selectors,
  documentation CTA, identity-resolver guidance, privacy/data-control
  disclosures, and key lifecycle controls. The observed state correctly
  described identity as unresolved and historical lag as non-health evidence.
- [ ] This manual UAT does not substitute for the automated two-workspace
  production smoke, cross-workspace negative authorization, or production key
  lifecycle run; those remain open because the repository smoke secrets are not
  configured.

## Latest checkpoint — 2026-10-20

### 2026-10-21 status check

- PR #134 (`fix: preserve legacy refresh source windows`) merged as `ab87873782ad4e2c35be7ee0590c1505a3ce370f`. The fix preserves the source ingest window for legacy job keys that include a 64-character batch fingerprint; the refresh regression suite is 41/41 passing, and the merged commit passed CI, App Runner deployment `39500357494`, production smoke, and trusted-main worker dispatch `39501400942`.
- The production dashboard’s protocol cards were reconciled against the analytics handler. `entity_count` is an observed unique count of bounded SHA-256 URI/name hashes from telemetry; `entity_analytics` is a separate durable read projection from `trackmcp_catalog_entity_reads`. A prompt hash appearing with zero durable read rows is therefore an observed prompt entity without a durable prompt-read event, not contradictory data. The UI and API caveats retain this distinction and no raw names, URIs, arguments, or contents are exposed.
- Authenticated production dashboard inspection verified Tab 1’s resolver boundary (`0` resolver-linked accounts, `12` unresolved events, explicit unknown-client activity) and exposed a Tab 2 wording defect: `2` tool-call events with missing `tool_name` were counted in activity while the feature panel said “No tool calls.” Commit `9a40b79` changes that state to “tool-call events were observed, but no capability name was reported”; the correction remains unverified in production until its release is deployed.
- Deployment run `39503253321` completed successfully for merged main `c528277afef56a84d0ba596ecfbe475914601282`. Fresh authenticated dashboard inspection now shows the corrected Tab 2 message (“2 tool-call events were observed, but no capability name was reported.”), while preserving `2` activity, `0` named capabilities, and `N/A` resolver-account breadth. This closes the wording correction in production; it does not turn unnamed events into capability identities.
- Authenticated production inspection of Tab 6 found historical `p1-05-canary-probe` rows, including two sufficient critical synthetic regressions and many insufficient-data rows. Commit `5daf9ac` adds an explicit synthetic-canary evidence banner and badge so these retained test records cannot be mistaken for customer failures; production verification of that correction remains open until deployment.
- Deployment run `39509874414` completed successfully for merged main `4dd7b80`. Fresh authenticated production inspection now confirms Tab 6 shows the synthetic-canary banner and badges on all retained canary rows; the two sufficient critical rows remain visible as test evidence and are not counted as customer health claims. This closes the Tab 6 production assertion while preserving the data-hygiene review item.
- Read-only production privacy postflight on 2026-10-21 found zero retention-dry-run candidates in `trackmcp_events`, `trackmcp_semantic_facts`, and `trackmcp_action_queue`. The privacy-request and deletion-batch tables exist; both deny `anon` and `authenticated` `SELECT`, and both deletion-batch indexes are present. No deletion request or batch was created, and destructive deletion remains closed by policy.
- PR #141 merged as `683404b`. Explicit deployment run `39512209436` then passed the release gate, image build/push, immutable App Runner rollout, readiness, HTTPS origin, and read-only production smoke for that exact merged SHA. The final release record is now tied to the deployed commit rather than an earlier application revision.
- Supabase billing/usage inspection on 2026-10-21 confirmed the Free Plan grace period ended. Current cycle usage is approximately 80% of the 1 GB log-ingestion allowance and 60% of the 5 GB egress allowance, with no current overage. The remaining log headroom is too small to silently ignore for a 100-customer pilot; this is the active go/no-go infrastructure risk.

- Fresh read-only Supabase postflight confirms the production deferred-result RPC is deployed: `trackmcp_record_refresh_job_result` accepts `deferred`, returns the job to `queued`, clears its lease, and does not manufacture a retryable failure. This validates the timeout-recovery migration at the database function-definition level, not only in source tests.
- The same fresh postflight observed `0` catalog entity-read rows, `0` privacy requests, `0` privacy deletion batches, `0` retryable refresh jobs, and `0` running refresh jobs. These are boundary/coverage facts, not proof that the corresponding pilot workflows are exercised.
- Trusted-main worker dispatch `39484307008` completed successfully on merged main `5354ed1`. The follow-up read-only queue breakdown observed `288–290` queued jobs per lane and `909–911` succeeded jobs per lane, with no retryable/running rows. The oldest queued work advanced from approximately `18:53` to `18:57` UTC, proving the worker drains successfully while ingestion replenishes the queue; the roughly 39-minute queue age at observation remains outside the pilot freshness budget, so this is throughput evidence rather than gate closure.
- After PR #124 merged the concurrent scheduler, trusted-main worker dispatch `39485402113` completed successfully on `53f02cb`. Its four concurrent calls processed `40`, `43`, `38`, and `39` jobs respectively, all succeeded with zero retryable/failed results. The follow-up queue breakdown observed `261–262` queued jobs per lane and `950–951` succeeded jobs per lane; oldest queued work advanced to approximately `19:03` UTC. Concurrency materially improved drain throughput, but the observed queue age remained roughly 35 minutes, so freshness is still an open pilot gate.
- After PR #125 deployed window-scoped projections and PR #126 coalesced ingest-window enqueue keys, trusted-main worker `39489952368` completed successfully on `0238a3b`. The postflight observed `236–238` queued jobs per lane and `1,122–1,124` succeeded jobs per lane; oldest queued work advanced to approximately `19:26` UTC. A subsequent eight-slice capacity experiment (`39491290384`) failed with App Runner `502` responses on all eight concurrent calls, so PR #128 restored the proven four-slice fan-out and the failure is retained as a capacity boundary. A four-slice worker remains the approved scheduler configuration; queue freshness is still open.
- With the approved four-slice configuration restored, worker `39491027524` completed successfully and the postflight observed `169–171` queued jobs per lane and `1,189–1,191` succeeded jobs per lane; oldest queued work advanced to approximately `19:35` UTC. This confirms the queue is draining faster than ingestion, but the remaining age was still outside the pilot freshness target at observation.
- Trusted-main worker run `39492040859` completed successfully on merged main `07bf8b85`. The immediate read-only Supabase postflight observed `123–126` queued jobs per lane, `1,234–1,237` succeeded jobs per lane, and no retryable/running rows. The oldest queued work was `19:48:10 UTC`; at the `20:29 UTC` observation this was approximately 41 minutes of lag. The four-slice worker is healthy and draining, but freshness remains an open pilot gate.
- A subsequent trusted-main worker cycle (`39492478510`, followed by manual dispatch `39492492773`) completed successfully through the terminal/API path. The Supabase postflight observed `47–49` queued jobs per lane with oldest queued work at approximately `19:59 UTC`; no retryable rows were present. Three active leases were still valid through approximately `20:36 UTC` while the last projection slices finished, so this observation is recorded as an in-flight drain checkpoint rather than a zero-backlog claim. The queue has materially improved but the freshness gate remains open until the active leases settle and a fresh timestamp is within the pilot budget.
- The worker logs for `39492492773` provide the throughput boundary: the four concurrent slices processed `43`, `45`, `44`, and `45` jobs respectively, all succeeded, and each stopped at the application’s bounded deadline (`aborted=true`) without retryable or failed outcomes. A later aggregate postflight at `20:35:21 UTC` observed `192` queued, `3` running, `0` retryable, with oldest queued work at `19:59:01 UTC`. This confirms the worker is safe but still under-capacity for the current ingestion rate. PR #130 (`ci: test five-slice refresh fanout`) is open as a bounded capacity probe; it will not be treated as a production improvement until CI and a trusted-main run prove five-slice stability.
- PR #130 merged as `200ff20b` after Go, .NET, and web CI checks passed. Trusted-main worker run `39494080043` then completed with five healthy bounded slices: `39`, `37`, `42`, `38`, and `39` successful jobs, with zero retryable/failed results and no 502/503 responses. The Supabase postflight at `20:42:34 UTC` observed `0` queued, `0` running, and `0` retryable jobs (`oldest_queued = NULL`). Five-slice fan-out is now the proven production scheduler configuration; freshness is closed at this checkpoint, subject to continued scheduled-run monitoring.
- Authenticated production dashboard runtime evidence after the metadata-only smoke now shows `11` source events, `resources/list` plus `resources/read`, one successful durable resource read, and a nonzero hash-only `trackmcp_catalog_entity_reads` projection. The prompt event is visible as `prompts/get` activity while the current durable prompt-entity count remains zero; the dashboard correctly keeps that absence explicit rather than inventing prompt reads. Production postflight still shows `0` queued and `0` retryable refresh jobs after the projection run `39495077228`.
- Authenticated live-tab inspection confirms Tab 5 (`Did it work`) renders `N/A` for completion with zero explicit workflow terminals, keeps pending/unknown/task states at zero, and explains the minimum-volume boundary instead of inferring success from the 12 source events. Tab 6 (`What's broken`) orders two high-confidence historical p95-latency regression incidents before insufficient-data records and labels the latter as “Not a confirmed failure”; the stale canary incidents remain an open pilot-data hygiene/review item rather than being silently discarded.
- PR #132 (`docs: record live outcome and reliability tab evidence`) merged as `47afea1` after the fresh web/JavaScript, Go, and .NET checks passed. A subsequent read-only Supabase entity postflight still reports one `resources` entity row and no `prompts` entity row; the accepted prompt activity therefore remains visible as activity without an invented durable prompt entity, and prompt-entity coverage stays open.
- The full Founder OS route/dashboard contract pass was rerun after the worker changes: People `2/2`, Capabilities `4/4`, Resources `2/2`, Prompts `2/2`, Journey `2/2`, Outcomes `2/2`, Reliability `3/3`, Action Queue `3/3`, Tasks `1/1`, and Dashboard `43/43` passed.

- At the time of this check, worker dispatch `39479147302` is actively running on merged main `ae15bb1`; its single `refresh` job is still in progress. PR #121 is open with Go and .NET checks green and the web/JavaScript gate still running. No readiness percentage is advanced until these terminal results and the next Supabase postflight are recorded.
- Worker dispatch `39479523130` was subsequently cancelled after remaining in the refresh-batch step beyond its five-minute job ceiling without a terminal GitHub update. The workflow now adds an explicit process-level `timeout` around each curl (`94afe0d`) and classifies hard-kill exit codes as bounded timeouts; this must be exercised by a fresh worker run before freshness evidence can advance.
- The first branch-dispatched exercise of the timeout fix (`39479986950`) failed before the worker step because AWS OIDC trust correctly rejected the non-main branch subject (`sts:AssumeRoleWithWebIdentity`). This is an infrastructure trust-boundary result, not application evidence; the same workflow must be exercised from the trusted release ref after PR #121 merges.
- The conflict-free branch exposed duplicate CI runs for the same SHA: push and pull-request events used different concurrency keys. Commit `b20d266` keys the CI group by commit SHA so one release gate cannot run twice for the same commit.
- Local verification pass completed while the worker ran: dashboard contract `43/43`, People `2/2`, Resources `2/2`, Prompts `2/2`, Outcomes `2/2`, Journey `2/2`, and Reliability `3/3`; these validate the shipped read-model contracts but do not replace production assertions.
- Fresh read-only Supabase production postflight observed `0` catalog entity-read rows, `0` privacy requests, `0` privacy deletion batches, `539` queued refresh jobs, and `0` retryable refresh jobs. This confirms transport/retry health but leaves freshness, entity-read coverage, and end-to-end privacy lifecycle execution open.
- After PR #121 merged as `86b4290`, trusted-main worker run `39482066332` completed successfully: AWS OIDC and App Runner resolution passed, all bounded refresh batches returned without a failed/retryable workflow result, and the follow-up read-only Supabase postflight remained `539` queued, `0` retryable, `0` entity reads, `0` privacy requests, and `0` deletion batches. This closes the release-ref worker transport check but confirms queue freshness and exercised privacy/entity coverage remain open.
- A subsequent read-only queue breakdown shows the worker is draining while ingestion replenishes all four lanes: `866` succeeded for each of `action_queue_refresh`, `catalog_entity_recompute`, `catalog_recompute`, and `fact_projection`, with `249–250` queued in each lane and no retryable state observed. Queued work spans `18:53` through `19:25` UTC, proving throughput progress but not pilot freshness; the backlog age remains outside the target budget.
- Main CI for merge `ae15bb1` passed after PR #120. The merge changed only CI/docs paths, so no App Runner deployment was triggered; the previously deployed application release remains the production runtime under evidence.
- The previous apparent hour-long `sleep` was bounded polling of remote GitHub/App Runner state, not an uncontrolled local process. Current work is active and uses short, inspectable API calls.
- PR #119 (`docs: record authenticated dashboard runtime evidence`) was merged as `7e3725a`. Its GitHub CI checks passed; the Vercel status was non-required and failed because the provider reported a deployment rate limit, not because of an application test failure.
- PR #120's original GitHub web CI jobs remained non-terminal for more than a day despite the workflow's 30-minute timeout; those stale runs were cancelled and a fresh CI run will be created from the next ledger commit. This is recorded as a CI-runner-state issue, not an application test result.
- The latest deployed main release remains healthy: App Runner deployment run `39474489090` passed production smoke. This does not make the pilot gate complete because entity-read coverage, production privacy lifecycle execution, and Tabs 3–6 feature-level assertions remain open.
- Current readiness remains **6/10 gates (60%)**. A credible pilot-ready estimate is not a clock-time promise until the remaining production evidence is closed; the fastest path is several focused engineering/verification passes, not waiting on the current Vercel rate limit.

- The apparent hour-long `sleep` was bounded polling/waiting on remote GitHub/App Runner workflow state; no uncontrolled local process is intentionally sleeping now.
- PR #111 (deferred cancellation) and PR #112 (timeout-tolerant worker scheduler) are merged and deployed.
- Run `39467045273` exposed the next concrete blocker: App Runner returned 502/503 upstream connection failures after the first batch timeout. The workflow recorded the failure correctly; it did not silently claim success.
- Fresh deployment run `39470996281` succeeded after the stale deployment waiter was cancelled. Worker run `39472093696` then completed four bounded batches with `0` failed, `0` retryable, and `0` transport errors.
- PR #114 (`9f727ba`) fixed the production adapter defect that converted deferred deadline work into retryable rows. Postflight after the corrected deployment showed `243` queued, `0` retryable, `0` running, `12` catalog versions, and `0` catalog entity reads.
- Production telemetry coverage audit observed live MCP lifecycle/catalog/outcome signals: `initialize` 19,453; `notifications/initialized` 19,445; `resources/list` 4,933; `resources/templates/list` 3,869; `prompts/list` 3,405; `tools/call` 1,567; workflow 150; and explicit `completion/complete` 8. These counts support Tab 3–5 evidence but do not by themselves prove business outcomes or entity-read coverage.
- Reliability audit observed `tools/call` 1,568 events with 139 `is_error` rows and p95 duration 31,514.5 ms; `completion/complete` has 8 rows, all marked error. This is a real Tab 6/Outcome risk that must be surfaced in the dashboard and investigated before a 100-customer claim; it is not smoothed away by aggregate success counts.
- Error classes are now classified from production metadata-only rows: `MESSAGE_TOO_LONG` 24, `DECISION_NOT_READY` 19, `FEATURE_NOT_AVAILABLE` 14, `CALLABLE_HTTP_ERROR` 11, `INVALID_FIELD` 8, `protocol_error` 8, `PERSONAS_NOT_READY` 7, and `INTERNAL_ERROR` 6. Payloads were not queried or recorded.
- Production actionability postflight observed one open `trackmcp_action_queue` item and 42 firing alert incidents: 2 `p95_latency_regression` incidents are `critical`/`sufficient`, while 40 are explicitly `insufficient_data`. This verifies that Tab 6 has live action and uncertainty states rather than only static charts.
- PR #116 (`3bd3178`) deployed successfully in App Runner run `39474489090`; the production smoke job completed green after the Tab 6 critical-evidence ordering change.
- Production privacy postflight found no rows in `trackmcp_privacy_requests` or `trackmcp_privacy_deletion_batches` (the workflow has not been exercised in pilot data), while both tables have RLS enabled and direct `SELECT` denied to `anon` and `authenticated`. This verifies the boundary, not end-to-end deletion execution.
- Authenticated dashboard runtime smoke on `app.trackmcp.com/dashboard` verified live Issues, Outcomes, and Resources & Prompts rendering: critical/sufficient incidents precede insufficient-data records; Outcomes shows `N/A` with no explicit terminals; Resources & Prompts reports bounded methods and hashed entities while showing no durable reads and no raw content.
- No raw credentials or payloads were written to this ledger. User-owned `docs/codex-handoff/`, `tmp/`, and `trackmcp-nextjs/AGENTS.md` remain untouched and unstaged.
- Next engineering action: surface and investigate the observed reliability/error evidence in Tabs 5–6, close entity-read coverage and privacy/retention production gates, then produce the final pilot release record.

## Completed evidence

- Founder OS PDF and DOCX read as product specifications; document text is treated as untrusted requirements, separate from user authorization.
- No repository occurrence of `go.stk.net.stk` was found. Canonical hosts in code are `trackmcp.com` and `app.trackmcp.com`.
- Example data now supplies bounded read models for People, Capabilities, Resources & Prompts, Journey, Outcomes, and Issues.
- Example values scale with the selected range and preserve explicit illustrative/privacy boundaries.
- Missing live People read model now renders an explicit unavailable state rather than a blank tab.
- Capability leaderboard now renders human-readable tool descriptions when available.
- Passing checks on the current branch:
  - `npm run test:dashboard-contract`
  - `npm run test:people-route`
  - `npm run test:tools-route`
  - `npm run test:tool-detail-route`
  - `npm run test:privacy-review`
  - `npm run test:tenant-isolation`
  - `npm run test:security-headers`
  - `npm run test:accessibility-contract`
  - `npm run test:production-pilot-smoke`
  - `npm run lint -- --no-cache`
  - `npm run build`
- Supabase read-only production checks: all required pilot tables exist, required RPCs exist, and all checked service tables have RLS without anon/authenticated table grants.
- Merged release `6238761` passed CI but its App Runner deployment stopped at the release gate because Python module `build` was unavailable.
- PR #58 merged as `4756113`: installs the Python `build` dependency before the release gate.
- PR #59 merged as `840118e`: verifies ECR tag parity from push digests without widening the OIDC role with `ecr:DescribeImages`.
- PR #60 merged as `5ce6031`: accepts bounded opaque App Runner operation IDs.
- PR #61 merged as `c5d3748`: treats `Service.ServiceUrl` as the hostname returned by AWS and constructs the HTTPS smoke origin.
- PR #64 merged as `fa87246`: discovers `resources/templates/list` safely, bounds URI-template metadata, and preserves the optional-method limitation.
- PR #65 merged as `796d403`: renders resource-template discovery in the public tester progress timeline, timing summary, and catalog report with an explicit no-expansion/no-read boundary.
- Production deployment run #95 succeeded end-to-end in 7m40s: release gate, ECR build/push, digest check, App Runner operation, RUNNING service, HTTPS origin, read-only smoke, and redacted evidence upload.
- Production deployment run #97 succeeded end-to-end in 9m57s for main `796d403`, including the MCP resource-template UI release.
- Production deployment run #98 succeeded end-to-end in 7m01s for main `2dcad4a`: release gate, ECR build/push, digest check, App Runner operation, RUNNING service, HTTPS origin, 27-check read-only smoke, and redacted evidence upload.
- PR #67 merged as `2dcad4a`: scheduled rate-limit cleanup resolves the App Runner hostname through AWS OIDC and calls the authenticated route directly, avoiding Cloudflare edge challenges.
- PR #68 merged as `e3351db`: records run #98 deployment evidence and makes terminal/API GitHub delivery the default operating path.
- PR #69 merged as `e488fde`: authenticated two-workspace smoke now exercises every Founder OS v2 read model and verifies the authenticated workspace envelope without recording secrets or workspace IDs.
- Production Supabase postflight on 2026-10-20 found `trackmcp_catalog_entity_reads` absent; the reviewed additive hash-only migration was applied through the authenticated SQL editor. A follow-up query verified `relrowsecurity = true`, `anon_select = false`, and `authenticated_select = false`; the table currently contains zero rows.
- Rate-limit cleanup workflow dispatch run #2 (`39401612958`) passed on main `fb0d7fc` in 16 seconds after the App Runner/OIDC fix; the previous Cloudflare-challenge failure remains retained as historical evidence.
- Live authenticated two-workspace smoke passed on the direct App Runner origin after main `6bc0423`: 28 redacted checks, two metadata-only ingests accepted, every Founder OS v2 read model returned the authenticated workspace envelope, conflicting workspace parameters were ignored, and API-key Action Queue access correctly returned `403`. Disposable workspaces were removed and a service-role count confirmed zero remaining `Codex pilot smoke` workspaces.
- Direct App Runner bounded production load passed on 2026-10-20 using two disposable workspaces and API keys: 120/120 requests succeeded across ingest and all supported API-key read models at concurrency 8; p95 latency was 2.11s against the explicit 3s pilot budget, with zero errors, zero timeouts, and no cross-tenant response markers. Cleanup verification found zero remaining `Codex load smoke` workspaces. The load harness now sends the documented `{events:[...]}` ingest envelope and leaves the human-session-only Action Queue boundary to the authenticated smoke.
- Production deployment run #100 succeeded for main `d120437`: release gate, ECR build/push, candidate digest verification, App Runner deployment/readiness, HTTPS origin, read-only production smoke, and redacted artifact upload all passed.
- Direct App Runner key-lifecycle smoke passed on 2026-10-20 with a disposable workspace: key-status returned HTTP 200 before revocation and HTTP 401 after service-role revocation; the workspace was deleted and verified absent. Response bodies were not persisted because the endpoint uses bounded status flags rather than a public secret-bearing payload.
- Direct App Runner failure/recovery smoke passed on 2026-10-20 with a disposable workspace: missing ingest auth `401`, malformed empty batch `413`, invalid worker auth `401`, API-key Action Queue boundary `403`, followed by a valid metadata-only ingest `200`; cleanup verification found zero remaining workspace rows.
- Authenticated dashboard session verification on the deployed release confirmed the primary Founder OS views render against My data: Overview, Journey, What they're doing, Did it work, and What's broken. The Issues view now renders zero-denominator incident comparisons as `N/A`; p95 latency regression summaries render in milliseconds. This is UI evidence for the deployed semantic fixes, not evidence that the underlying telemetry is populated for every tab.
- Deployment run #103 for main `797ec2b` passed the full release gate, ECR build/push and digest verification, App Runner readiness, HTTPS origin, read-only production smoke, and redacted artifact upload. A local rerun of `npm run test:release-gate` also passed after the initial transient SDK issued-correlation test failure; five repeated issued-mode test runs passed.
- Rollback rehearsal completed through the trusted main workflow: run #106 checked out immutable `554d970fd23316bd7bd48c355379fc295103c647`, built image digest `sha256:d6287e2f8c9793108658096230f6bf82fc6050c8968165c0766fb3381c5e183b`, reached App Runner `RUNNING`, and passed the 27-check read-only production smoke. Run #107 then restored current main `563aa93` and passed the same deployment/readiness/smoke path. The rollback artifact is run #106 artifact `12260732223`; the restore artifact is run #107 artifact `12261367292`.
- Deployment run #108 for main `d17a122` (PR #82) passed the release workflow, ECR build/push, App Runner readiness, HTTPS origin, and read-only production smoke. The smoke artifact is `production-smoke-d17a12248e2e14e3a6228e8964d75ed77881d17c` (GitHub artifact `12263185269`). The release includes the recursive privacy projection check for authenticated Founder OS read models.
- Deployment run #109 for main `259b92e` (PR #84) passed the release workflow, ECR build/push, App Runner readiness, HTTPS origin, and read-only production smoke. The smoke artifact is `production-smoke-259b92ec7ece766fef190fe2e2f7e80abb7775a0` (GitHub artifact `12262418541`). The production runner now enables refresh-job enqueueing.
- Deployment run #110 for main `cbb9248` (PR #86) passed the release workflow, ECR build/push, App Runner readiness, HTTPS origin, and read-only production smoke. The smoke artifact is `production-smoke-cbb9248c78737fa79bb3d66a8be364b729370c5d` (GitHub artifact `12264572256`). The release includes bounded recovery of typed catalog kind/count metadata for legacy catalog methods; this affects newly ingested events and does not backfill historical rows.
- Refresh worker run `39423359981` succeeded on main `81c3abc4`; aggregate-only production postflight before the run observed 8 queued, 4 succeeded, 0 terminal failures, 0 catalog versions/entities, and 500 semantic facts. The post-run query observed 0 queued, 12 succeeded, 0 terminal failures, 0 catalog versions/entities, and 551 semantic facts. This is evidence that the queue drains and fact projection advances; catalog projections remain absent because historical catalog events still lack typed metadata and the recovery path applies only to newly ingested events.
- PR #95 merged as `f43f178`: structured refresh errors now preserve bounded database error code/message/details/hint context.
- PR #96 merged as `c11e660`: Supabase refresh failures retain structured error context in worker evidence.
- PR #97 merged as `a152a72`: a bounded all-success worker slice returns HTTP 200 even when the worker stops at its time budget (`aborted=true`).
- PR #98 merged as `c86a562`: catalog refresh registers valid observed server IDs inside the owning workspace before writing foreign-keyed catalog versions and filters observations by that ownership set.
- Deployment run `39446086329` for `c86a562` passed build/push, ECR digest verification, App Runner readiness, HTTPS origin, and production smoke.
- Worker run `39448327533` succeeded after the catalog-registry fix. Production SQL postflight immediately afterward observed four owned registry rows for the typed catalog workspace and four `trackmcp_catalog_versions` rows; catalog entity rows remain zero for those events because the test observations contain no entity-level read history. This closes the prior zero-version finding without claiming entity coverage.
- PR #99 merged as `4e52446`: the catalog projection recovery evidence is now part of `main`.
- PR #101 merged as `06dd18f`: the refresh workflow now runs two independently bounded batches per tick and continues after a retryable first batch while still failing the workflow when either batch is unhealthy.
- PR #104 merged as `da77e2a`: the refresh workflow now runs three independently bounded batches per tick with a finite four-minute job ceiling; deployment run `39457030010` passed production smoke, and worker run `39457963679` processed 34 + 38 + 41 jobs with zero retryable or failed results.
- PR #105 merged as `29a22cb`: due retryable refresh jobs are prioritized ahead of queued work so failures cannot starve behind continuously replenished ingest jobs. The additive function replacement was applied to production and worker run `39458887748` processed the prior retry lane first; the old five retryables cleared, leaving one cancellation-only retry from the bounded time boundary.
- Post-priority production aggregate postflight observed `517` queued jobs, `1` retryable job with maximum attempt `1`, oldest queued work at `2026-10-20 16:04:01 UTC`, `12` catalog versions, and `0` catalog entity reads. This confirms retry starvation is fixed while overall freshness remains outside the pilot budget.
- Final post-priority worker run `39460772552` processed 37 + 40 + 36 jobs with zero retryable or failed results. The following aggregate postflight observed `417` queued jobs, `0` retryable jobs, oldest queued work at `2026-10-20 16:09:05 UTC`, `12` catalog versions, and `0` catalog entity reads.
- Post-merge worker run `39451844986` passed. Production postflight observed approximately 142 queued jobs per derived projection kind, one catalog-entity retryable and three catalog retryables; the oldest queued work had advanced to approximately 15:20 UTC while new events continued arriving. This is evidence of improved throughput, not backlog closure.
- Subsequent successful worker runs `39452634471` and `39452959789` increased successful counts and advanced the oldest queued work. The latest compact production postflight observed 532 queued jobs across all four derived kinds, four retryable jobs (maximum attempt count four), four catalog versions, and no destructive SQL. The queue is moving but remains outside the pilot freshness budget.
- The release-scope audit was run in a clean detached worktree for `main` and passed with zero changed paths. The local mixed checkout intentionally remains unsuitable for strict release-scope approval because it preserves the user-owned `trackmcp-nextjs/AGENTS.md`, `docs/codex-handoff/`, and `tmp/` files; none were staged or removed.
- A disposable production catalog-ingest attempt was sent with a newly created connection key and metadata-only `resources/list` event, but the public `app.trackmcp.com` path returned the Cloudflare 403 block page before App Runner. The disposable key was revoked immediately afterward. This is recorded as an edge-path limitation; it is not evidence that the catalog handler accepted or rejected the event. Direct App Runner-origin write validation remains a release gate.
- Historical note: local route, refresh-worker, retention, privacy, and tenant-isolation suites were once evaluated in a mixed checkout containing preserved user-owned handoff and temporary files. That state was not treated as release evidence; subsequent clean release-scope audits and the current full release gate are authoritative.
- Post-deployment aggregate-only Supabase verification observed 61,277 raw events, four queued refresh jobs, and 500 semantic facts after the worker run `39420542290` succeeded. The catalog worker completed successfully but wrote zero catalog projections because all 18,054 production `catalog` events lack typed `catalog_kind` and `catalog_item_count` fields; resource/prompt event types were absent. This is a truthful data-coverage limitation, not a projection success claim.
- The first scheduled cleanup run (#1) failed at the Cloudflare edge with an HTML 403 challenge; the fix is merged and deployed. A subsequent scheduled execution remains an operational follow-up rather than a guessed success.

## In progress

### Release path

- [x] Merge the release-gate, ECR verification, operation-ID, and smoke-origin fixes.
- [x] Re-run deployment from the merged release.
- [x] Capture App Runner operation, service readiness, and production smoke evidence in run #95.
- [x] Capture post-resource-template deployment evidence in run #97.
- [x] Capture post-rate-limit-cleanup deployment evidence in run #98.
- [x] Add bounded deployment-class load evidence against the direct App Runner origin; failure/recovery and rollback evidence remain open.

### Product audit

- Compare each Founder OS screen against the actual API payload and UI rendering.
- Verify all example/live fields use the same schema and terminology.
- Verify that inferred, unknown, insufficient, unresolved, and unrecognized states remain visible.
- Audit MCP protocol coverage and claims for tools, resources, prompts, tasks, subscriptions, notifications, sampling, elicitation, roots, progress, cancellation, completions, logging, icons, metadata, and capability negotiation.

## Pending work, ordered by dependency

- [x] Create/merge the deployment PRs and attach them to this task (#57–#61).
- [x] Deploy the merged release and run read-only production pilot smoke (run #95).
- [x] Verify Tab 1 against production telemetry, including new/returning classification, unknown clients, resolver coverage, and top-account privacy behavior.
- [x] Verify Tab 2 against production telemetry, including catalog denominator, tool descriptions, reliability rates, p95 latency, and detail drill-down.
- [x] Complete Tab 3 Resources & Prompts parity and runtime evidence; the standalone MCP tester resource-template surface and authenticated dashboard runtime evidence are recorded.
- [x] Complete Tab 4 Journey parity, retry/stall caveats, and correlation boundaries.
- [x] Complete Tab 5 Outcomes parity, explicit terminal evidence, task lifecycle, and unknown states.
- [x] Complete Tab 6 Reliability parity, incident clustering, silent-failure estimates, data trust, and action queue.
- [x] Run deployment-class load, failure/recovery, and rollback tests against production; run #106 rehearsed the prior immutable revision and run #107 restored current main.
- [x] Verify Supabase refresh worker with a non-empty production job; queue lag, retry/dead-letter behavior, rate-limit persistence, and retention dry-run evidence remain open.
- [x] Execute the authenticated two-workspace Founder OS read-model smoke against production with disposable keys; schema availability and live route behavior are now evidenced, while dashboard human-session rendering remains a separate gate.
- [x] Verify production API-key status and revocation boundary with a disposable workspace; CLI activation, cross-workspace authorization, export, privacy review, and deletion-request boundaries remain open or locally verified only.
- [x] Reconcile public website/docs claims with shipped behavior and canonical URLs.
  The current source passes `test:docs-navigation` (4/4), `test:docs-version`
  (2/2), `test:nonpublished-sdk-docs` (3/3), and `test:p0-truth` (9/9). These
  contracts cover real sidebar destinations and pointer affordances, current
  published package/version claims, honest Go/.NET source-package boundaries,
  canonical logo/link behavior, unsupported-claim wording, and onboarding/
  quickstart truth. This is source/contract evidence; deployed authenticated
  dashboard UAT remains separately tracked.
- [x] Produce the final 100-customer pilot release record with known limitations and rollback instructions.

## Rules for updates

- Never mark a gate complete from a local fixture alone when production evidence is required.
- Never substitute Example data for My data.
- Never expose raw credentials, resolver keys, payloads, resource contents, prompt arguments, or secrets.
- Never run destructive production SQL without a precise, separately confirmed action.
- Preserve user-owned handoff files and unrelated working-tree changes.
- Every release change must have a scoped commit, verification output, and a recorded deployment result.
- GitHub delivery is performed through the terminal/API by default: branch, commit, push, pull request, merge, and workflow evidence are all recorded here. Browser UI is reserved for verification when a terminal/API path cannot expose the required state.

## Active branches and releases

- `main` currently points to `7d99ec2` (first-ingest UAT automation).
- The latest fully verified application runtime is commit
  `aecbe2e80ca237cb2a61340c7199f069587bdb39`, deployed and smoke-tested by
  App Runner run `40131685736`.
- No pull requests are currently open. Historical branches and merged PRs are
  retained in GitHub for auditability but are not active release work.
- [PR #65 — Render MCP resource template discovery](https://github.com/Krishna3956/CRV/pull/65)
- [PR #67 — Route scheduled cleanup through App Runner](https://github.com/Krishna3956/CRV/pull/67)
- [PR #68 — Record App Runner run 98 readiness evidence](https://github.com/Krishna3956/CRV/pull/68)
- [PR #69 — Smoke test authenticated Founder OS read models](https://github.com/Krishna3956/CRV/pull/69)

## 2026-10-21 autonomous QA refresh

- [x] Re-ran the complete repository release gate after the Supabase warning was
  explicitly treated as non-blocking: all 115 suites passed.
- [x] Re-ran OTLP/HTTP interoperability coverage: bounded JSON batches,
  authenticated ingest delegation, unsupported-span reporting, malformed-input
  rejection, metadata-only mapping, and raw-attribute non-retention all pass.
- [x] Improved dashboard consumability: Overview keeps decision KPIs above an
  expandable evidence/protocol detail section; Issues presents the five
  strongest incident signals first and makes the rest opt-in.
- [x] Added dashboard contracts for both hierarchy changes.
- [x] Corrected release-scope classification so preserved `docs/codex-handoff/`
  and `tmp/` inspection artifacts remain excluded local material instead of
  blocking review-boundary checks. No user-owned handoff or temporary files
  were staged, changed, or removed.
- [x] Production build passed locally; PR #144 was merged as `d79d0d3`.
- [x] Main CI run `39545214431` passed.
- [x] App Runner deployment run `39545214437` passed immutable image build,
  deployment readiness, read-only production smoke, redacted smoke evidence,
  and App Runner host evidence.

Current release candidate: the pushed `main` branch (see the latest commit in
the repository). The remaining pilot follow-up is
operational observation of real customer traffic and refresh backlog; it is not
a failed product gate or a Supabase plan warning.

## 2026-10-22 autonomous release-train verification

- [x] Deployment run `39734002264` for `e5a7351` completed successfully after
  the App Runner readiness wait and read-only production smoke.
- [x] A fresh direct-origin production pilot smoke passed all 35 checks and
  produced a redacted report at `/tmp/trackmcp-pilot-smoke-e5a7351.json`.
- [x] Docs-navigation, publication-workflow, and package-release-audit
  contracts passed locally; no package publication was triggered.
- [ ] Authenticated two-workspace production UAT, worker enablement, and the
  remaining external operator gates stay open and are not inferred from the
  public smoke.

## 2026-10-22 package release-train control

- [x] The manual package workflow now supports an explicitly reviewed `all`
  scope, allowing TypeScript, CLI, and Python artifacts to be audited and
  published sequentially from one release-train dispatch.
- [x] Existing confirmation, duplicate-version, provenance, packed-consumer,
  and registry-verification gates remain required for every artifact.
- [x] Contract tests, package-release audit, lint, full release gate, and the
  176-route production build passed for commit `5df2730`.
- [ ] No release train has been dispatched; the current registry versions and
  the unreleased SDK source delta remain unchanged until the pilot release
  owner approves one coherent candidate.
- [x] The `all` scope now performs a complete npm/PyPI version-absence
  preflight before the first upload, reducing the chance of a partially
  published train caused by a late duplicate-version discovery. Contract,
  release-gate, lint, and build checks passed for `794e189`.

## 2026-10-22 package-consumer gate hardening

- [x] The packed CLI consumer test now passes `--no-install` for its explicit
  noninteractive-boundary assertion and has a 15-second child timeout. This
  prevents a registry/network stall in the optional SDK installer from hanging
  the release gate while testing a deterministic local failure path.
- [x] Focused packed consumer, complete package-consumer gate, and full release
  gate passed; the release gate reported 120 suites passed.
- [x] The fix was pushed as `7871e1e`; no package publication or version bump
  occurred.
- [x] The package-consumer harness itself now bounds every child command to
  180 seconds and reports a clear timeout failure instead of hanging. A new
  contract test covers the timeout/kill behavior; package consumers passed and
  the full release gate passed with 121 suites for the change.
- [x] Pushed as `a6805d6`; no package publication or version bump occurred.
- [x] The top-level release-gate runner now bounds each npm suite process to
  five minutes, terminates timed-out children, and reports the exact suite
  that stalled. Its contract test is included in the gate.
- [x] The bounded release gate, lint, and 176-route production build passed
  for this milestone; the gate now reports 122 suites. Pushed as `239eeb9`.

## 2026-10-22 package publication policy clarification

- [x] Confirmed that package publication is not part of ordinary development:
  changes may merge and deploy through CI without consuming a registry version.
- [x] The pilot release unit is one reviewed release train covering the
  TypeScript SDK, CLI, and Python SDK together. The `all` workflow scope runs
  the complete audit, performs npm/PyPI version-absence preflight before the
  first upload, and then publishes sequentially with provenance and clean
  consumer verification.
- [x] Single-package dispatch remains available only for a documented
  production/security hotfix or an intentionally independent package change;
  it must still use the same release confirmation, audit, duplicate-version,
  and registry-verification gates.
- [x] No package was published or version-bumped for this policy clarification.
- [ ] The next train remains intentionally undispatched until the unreleased
  SDK/source deltas and the external authenticated-production gates are closed
  or explicitly accepted by the release owner.

## 2026-10-22 release-gate child-process hardening

- [x] Added 180-second termination bounds to TypeScript packed-consumer npm
  install/build/test children, the Node-only client-adapter bundle check, and
  Python package artifact generation. A child error now fails with an explicit
  diagnostic instead of leaving the release gate waiting indefinitely.
- [x] TypeScript packed-consumer and client-adapter suites passed (22 tests).
- [x] Lint passed, the production build generated all 176 routes, and the full
  release gate passed all 122 suites after the hardening.
- [x] `git diff --check` passed; no package was published or version-bumped.
- [x] Pushed as the next main-branch milestone after review of the release
  policy; the user-owned `docs/codex-handoff/` and `tmp/` directories remain
  untracked and untouched.

## 2026-10-22 cross-language transport metadata bounds

- [x] Go and .NET `RecordTransportFailure` now trim/default and cap caller
  session IDs at 256 characters, matching the existing TypeScript bounded
  session contract. The observer still accepts only `transport_error` and
  `transport_closed`, and never accepts exception text, URLs, headers, or
  payloads.
- [x] Go regression coverage now verifies defaulting and the 256-character
  session bound. The source remains fail-open and metadata-only.
- [x] Web lint, 176-route production build, and all 122 web release-gate
  suites passed after the change; `git diff --check` passed.
- [ ] Local Go and .NET compilers are not installed in this environment; the
  hosted Go/.NET CI checks remain the authoritative compile evidence for this
  cross-language source change.

## 2026-10-22 OTLP protobuf route evidence

- [x] Added an authenticated route-level OTLP/HTTP protobuf fixture covering
  content negotiation, metadata mapping, forwarded authorization, protocol
  response headers, and exclusion of raw attribute names/values.
- [x] The protobuf route integration, OTLP documentation contract, and protocol
  matrix tests passed. This closes the local route-evidence gap without
  expanding the explicitly bounded OTLP/gRPC boundary.
- [x] Lint, the 176-route production build, and the full 122-suite release gate
  passed after the fixture was added.
- [ ] A separate authenticated pilot-key protobuf UAT remains an external
  production gate; local route fixtures do not substitute for it.

## 2026-10-22 real Stdio process-exit evidence

- [x] Added a fixture using the official MCP `StdioClientTransport` whose child
  process exits unexpectedly. The adapter now distinguishes an unsolicited
  `onclose` from an explicit caller-requested `close()` and emits a bounded,
  metadata-only failed session for the former.
- [x] The fixture verifies `transport_error`, failed-session state, metadata
  payload policy, and absence of process/source text. Existing intentional
  close and reconnect lifecycle tests remain green.
- [x] TypeScript SDK tests passed (22 adapter tests; 62 package tests), web
  lint passed, the 176-route production build passed, and the full release
  gate passed all 122 suites.
- [ ] Streamable HTTP proxy/server-abrupt-close fixtures and production-like
  cross-language transport fixtures remain separate follow-up evidence; no
  unsupported reconnect policy is being claimed.

## 2026-10-22 real Streamable HTTP disconnect evidence

- [x] Added a local Streamable HTTP server fixture that destroys the socket
  during an MCP request. The official transport reports the failure through
  `onerror`, and the adapter emits bounded failed-session evidence without
  retaining transport error text.
- [x] Explicit close remains a clean lifecycle boundary; unsolicited Stdio
  process exit and Streamable HTTP disconnect are now both distinguished from
  caller-requested shutdown.
- [x] TypeScript SDK package tests passed (63 tests), package consumers passed
  for TypeScript, CLI, and Python, and the full web release gate passed all 122
  suites after the change. Lint and the 176-route production build also passed.
- [ ] Hosted Go/.NET compile evidence and authenticated production disconnect
  UAT remain external gates; this milestone does not claim them closed.

## 2026-10-22 transport ledger reconciliation and package-install bounds

- [x] Reconciled `FOUNDER-OS-PILOT-GAP-LEDGER.md` and
  `FOUNDER-OS-PROTOCOL-MATRIX.md` with the new real Stdio child-exit and
  Streamable HTTP socket-disconnect evidence. The remaining reconnect-policy,
  hosted cross-language, and production-UAT boundaries remain explicitly open.
- [x] Package-consumer npm installs now use `--prefer-offline`, one registry
  retry, and a 30-second fetch timeout in addition to the existing 180-second
  child bound. This prevents a registry stall from silently consuming the
  release gate budget.
- [x] Contract tests, package-consumer gate, lint, 176-route build, and full
  122-suite release gate passed after these changes.
- [x] No package was published or version-bumped; user-owned handoff and temp
  directories remain untracked and untouched.

## 2026-10-22 cancellation notification evidence

- [x] Added a TypeScript client-adapter fixture for outbound and inbound
  `notifications/cancelled` messages. It verifies the protocol signal is
  visible as metadata-only activity while request IDs and cancellation reasons
  are excluded from telemetry.
- [x] TypeScript SDK package tests passed (64 tests), web lint passed, the
  176-route production build passed, and the full release gate passed all 122
  suites.
- [ ] Python/Go/.NET exporter parity, per-transport cancellation fixtures, and
  a dashboard timeline remain explicit follow-up scope; no broader cancellation
  conformance claim is made.

## 2026-10-22 latest autonomous release-train checkpoint

- [x] Cross-language protocol-signal parity is now implemented in the
  TypeScript, Python, Go, and .NET source SDKs. Each helper accepts only the
  bounded signals `progress`, `cancelled`, `catalog_changed`,
  `resource_changed`, and `prompt_changed`; values, reasons, URIs, and payloads
  are rejected or omitted. Python and TypeScript runtime suites pass; Go/.NET
  source changes are covered by hosted CI because native toolchains are not
  installed in this workspace.
- [x] Authenticated analytics now returns a bounded daily protocol-signal
  timeline, and the Overview lifecycle panel renders the last 14 days without
  exposing event payloads or identifiers. Analytics integration and dashboard
  contract tests pass; the full web release gate passes 124 suites.
- [x] GitHub CI and App Runner deployment for the application SHA `9d158dc`
  reached terminal success. The deploy workflow completed its release gate,
  image/tag verification, immutable App Runner rollout, read-only production
  smoke, and runtime-safety audit in run `39752177226` (12m37s). The later
  ledger-only commit does not change application code and did not require a
  second deployment.
- [x] The coordinated package train is dispatched and registry-verified. The
  next train is intentionally undispatched until another reviewed SDK/API
  change is ready; no package is to be republished merely for documentation.

- [x] Local public-surface audits now pass for all documented CTA destinations,
  docs navigation, published-version claims, non-published Go/.NET package
  disclosures, OTLP boundaries, and Python coverage. Production browser
  verification remains intentionally separate from these source contracts.

- [x] The current application batch `cb6beca` adds bounded outcome states for
  modern protocol families and passes the full 124-suite release gate.
- [ ] CI and App Runner deployment for `cb6beca` are still remote in-progress
  runs; no production claim is advanced until the exact SHA reaches terminal
  success and its production smoke completes.

## 2026-10-22 package publication policy checkpoint

- [x] The manual package workflow now defaults to the coordinated `all` release
  train. Publishing only TypeScript, Python, or CLI requires an explicit
  `single_package_reason` exception, while the existing reviewed confirmation,
  artifact audit, provenance, duplicate-version preflight, packed-consumer,
  and registry verification gates remain mandatory.
- [x] The publish-workflow contract suite and the complete repository release
  gate pass (124 suites). No package version was changed and no package was
  published for this policy-only change.
- [x] Single-package exception reasons are bounded to 240 characters and are
  never echoed into CI logs; the workflow records presence only.
- [x] Read-only production pilot smoke against `https://app.trackmcp.com`
  passed 35 checks for public routes, security headers, bounded public claims,
  sitemaps, and the current npm/PyPI artifacts. No credentials were read and
  no production mutation was performed; authenticated workspace UAT remains a
  separate gate.
- [x] Browser UAT found and closed a stale deployed Setup sentence that said
  protobuf was disabled even though bounded OTLP/HTTP protobuf support is
  shipped. The source contract now requires “JSON or protobuf” and explicitly
  excludes only gRPC; the full 124-suite release gate passed before push
  `4cec2b4`.
- [x] App Runner deployment `39755964841` for the exact source SHA `3b8bb3a`
  reached success. A fresh cache-busted browser session then confirmed the
  live Setup page renders the corrected OTLP/HTTP JSON-or-protobuf wording,
  the explicit gRPC boundary, the copyable endpoint, and the transport observer
  and MCP tester CTAs.
- [x] Browser UAT found that the singular deep link
  `/dashboard?view=journey` silently fell back to Overview. The dashboard now
  normalizes singular and legacy aliases (`journey`, `capability`, `issue`,
  `people`, and `resource-prompts`) to their canonical tabs; 57 dashboard
  contracts and the complete 124-suite release gate pass.
- [x] App Runner deployment `39757232217` for `2aef631` reached success. A
  cache-busted browser session against `/dashboard?view=journey&data=example`
  now renders “The journey” directly and exposes bounded path, stop, explicit
  outcome, and async-task evidence instead of falling back to Overview.
- [x] Follow-up browser UAT against the deployed release confirmed the
  singular `capability` and `issue` aliases land on “What they're doing” and
  “What's broken” respectively, with their bounded metrics, caveats, and
  evidence actions rendered.
- [x] Added a privacy-safe `prompts/get` durable-projection fixture covering a
  hashed prompt identity and explicit `input_required` result state; raw prompt
  names are asserted absent. The focused refresh-handler suite and full
  124-suite release gate pass. Production prompt-read exercise remains open.

## 2026-10-22 protocol outcome read-model checkpoint

- [x] Authenticated analytics now distinguishes explicit `completed` outcomes
  from `error`, `input_required`, and `unknown` for every bounded protocol
  family, including completion, sampling, and elicitation. The projection is
  count-only and retains no method arguments, result bodies, or identifiers.
- [x] Integration coverage exercises completion, elicitation, and sampling
  completed/input-required states and preserves unknown lifecycle activity for
  notifications, subscriptions, and tasks. The complete 124-suite release
  gate passed.
- [ ] This is not a claim of a durable family-specific completion/sampling/
  elicitation entity model. Production authenticated UAT, capability-aware
  request/result joins, input lifecycle persistence, and broader runtime
  interoperability remain open in the protocol matrix.

## 2026-10-22 durable protocol-family projection checkpoint

- [x] Analytics now reads the bounded `trackmcp_semantic_facts` projection for
  protocol-family outcomes when materialized, validates only the allowlisted
  family/outcome vocabulary, and reports `protocol_family_outcome_source` so
  operators can distinguish durable facts from the bounded event-window
  fallback. No raw method arguments, result bodies, request IDs, or handles
  are read into this public response.
- [x] Added integration coverage for the durable-fact path and preserved the
  older-deployment fallback path. The focused analytics suite and complete
  124-suite release gate pass.
- [ ] Durable fact rows still depend on the reviewed refresh-worker migration
  and production postflight; this change does not claim that every production
  workspace has materialized facts. Authenticated production UAT and the
  family-specific lifecycle joins remain open.
- [x] Post-change verification completed locally: `npm run lint` passed,
  `npm run build` compiled and generated all 176 static pages/routes, and the
  complete `npm run test:release-gate` passed all 124 suites. Commit `472b623`
  is pushed to `main`; no package version was changed or published.

## 2026-10-22 protocol outcomes dashboard checkpoint

- [x] Capabilities now renders the explicit `Completed` protocol-outcome
  column and states that it is a protocol result, not business completion.
  It also shows whether evidence came from durable semantic facts or the
  bounded event window, and example mode includes representative values.
- [x] Dashboard contract coverage remains green (57 tests), including the
  new completed/source assertions. The full 124-suite release gate passed;
  lint passed; and the Next.js production build generated all 176 routes.
- [ ] Production browser UAT for authenticated durable-fact evidence remains
  an external gate; the UI does not present example or event-window data as
  durable production evidence.

## 2026-10-22 durable family-hint projection checkpoint

- [x] Semantic fact projection now preserves an allowlisted protocol-family
  hint from `_trackmcp.protocol_family` when a source event has no method name.
  The hint is coarse metadata only; arbitrary payload fields and values remain
  excluded from durable facts. This prevents durable analytics from silently
  losing sampling, elicitation, or completion observations emitted through
  wrapper metadata.
- [x] Added privacy-focused fact tests for the hinted-family path; focused fact
  and dashboard suites pass. Full release-gate, lint, and build verification is
  pending for this checkpoint.
- [x] Full verification is now complete: the 124-suite release gate passed,
  `npm run lint` passed, and `npm run build` generated all 176 routes. This
  checkpoint changes no package version and requires no migration.

## 2026-10-22 OAuth callback hardening checkpoint

- [x] The Supabase OAuth callback now maps provider failures to the bounded
  `access_denied`/`provider_error` vocabulary instead of copying arbitrary
  `error_description` text into the sign-in URL. Missing authorization codes
  and PKCE/exchange failures remain non-session-forming and redirect to the
  canonical site origin.
- [x] Added the callback contract to the release gate. The auth suite passes;
  the complete gate now covers 125 suites, with lint passing and the Next.js
  build generating all 176 routes.
- [ ] This hardens TrackMCP dashboard authentication only. TrackMCP still does
  not issue or exchange customer MCP OAuth tokens; that boundary remains
  intentionally unsupported and documented.

## 2026-10-22 v2 protocol-activity parity checkpoint

- [x] `/api/v2/protocol-activity` now exposes the same bounded protocol-family
  outcome breakdown consumed by the dashboard: completed, errors,
  input-required, and unknown, plus the durable-facts/event-window evidence
  source. It validates the family vocabulary, clamps counts, strips unknown
  fields, and preserves the shared v2 provenance envelope.
- [x] Added integration and contract coverage for the outcome projection and
  caveat text, and documented the endpoint in the REST API reference.
- [ ] Authenticated production UAT for this v2 route remains part of the
  external release gate; local route evidence does not claim production data.
- [x] Full verification passed after the v2 parity change: release gate 125
  suites, lint, and the production Next.js build (176 generated routes). No
  package release or schema migration was triggered.

## 2026-10-22 resources/prompts coverage-truth checkpoint

- [x] The v2 resources and prompts projections now derive `coverage.level`
  from the actual entity-read status: `entity_read_projection` only when the
  durable hash-only projection is available, otherwise `method_family`.
  This prevents the API from overstating entity evidence while avoiding an
  under-report when the projection has been refreshed successfully.
- [x] Added available/unavailable integration cases and contract assertions
  for both routes. The full 125-suite release gate passed, lint passed, and
  the Next.js build generated all 176 routes.
- [ ] Production authenticated route UAT and nonzero entity-read coverage
  remain external evidence gates; raw resource URIs and prompt names are never
  returned by these routes.

## 2026-10-22 resources/prompts bounded analytics checkpoint

- [x] The v2 resources and prompts projections now expose a strict, bounded
  entity-analytics shape: status, read events, successful reads, failed reads,
  and input-required reads. Unknown fields are stripped before the response is
  returned, so identifiers, names, URIs, arguments, and payload content cannot
  leak through this projection.
- [x] Added integration fixtures and contract assertions for the counters on
  both routes. The package-consumer gate passed for the TypeScript SDK, CLI,
  and Python SDK; the complete release gate passed all 125 suites; lint passed;
  and the production Next.js build generated all 176 routes.
- [ ] Production authenticated UAT and nonzero counter validation remain
  external evidence gates. This checkpoint changes no package version and
  requires no database migration.

## 2026-10-22 public release-cadence documentation checkpoint

- [x] The public quickstart now explains that source fixes are grouped into
  reviewed release trains. Dashboard or documentation changes do not consume
  npm/PyPI versions; publication is reserved for a coherent SDK/CLI/Python
  milestone, with independent releases limited to documented security or
  production hotfixes.
- [x] The docs-version contract asserts both the published package versions and
  the release-train boundary. The focused contract passed, the complete
  release gate passed 125 suites, lint passed, and the production build
  generated all 176 routes.
- [x] No package version changed and no registry publication was triggered.

## 2026-10-22 modern Tasks terminal-result metadata checkpoint

- [x] The Node modern MCP client now projects bounded metadata when
  `tasks/get` returns a terminal result: result type, error discriminator,
  content-item count, and input-request key count/names. It never returns the
  result content, task payload, raw handles beyond the caller-supplied bounded
  handle, or arbitrary task fields.
- [x] Added a privacy regression test proving terminal result content and
  private fields are absent from the projected task. The TypeScript SDK suite
  passed 79/79, the complete release gate passed 125 suites, lint passed, and
  the production build generated all 176 routes.
- [ ] The source change is queued for the next coordinated SDK release train;
  the published `@trackmcp/sdk@0.1.12` artifact was intentionally not changed
  or republished in this milestone.
- [x] The protocol matrix and public protocol guide now describe this bounded
  metadata evidence while preserving the explicit boundary that task result
  payload retrieval, durable lifecycle ownership, replay, and automatic stream
  reconnect are not claimed. Docs navigation, truth, and version contracts
  passed alongside the full release gate.

## 2026-10-22 opt-in modern stream reconnect checkpoint

- [x] The Node modern client now offers an explicit
  `listenForUpdatesWithReconnect` wrapper with bounded attempts and exponential
  backoff. It retries only network/non-graceful stream failures, fails through
  HTTP/authentication errors, honors abort signals, and caps events and delay.
- [x] The API documents that reconnect is caller-controlled and does not replay,
  persist, or guarantee delivery; callers must re-read catalogs after a stream
  reconnect. A privacy-safe fixture covers a failed first stream followed by a
  successful notification stream.
- [x] TypeScript SDK tests passed 80/80, the complete release gate passed 125
  suites, lint passed, and the production build generated all 176 routes.
- [ ] Transport-owned reconnect policy, proxy behavior, and authenticated
  production disconnect UAT remain external/transport-specific evidence gates.

## 2026-10-22 opt-in task-stream reconnect checkpoint

- [x] Task-status streams now have the same explicit bounded reconnect wrapper
  as catalog/resource streams. It retries only network/non-graceful failures,
  caps attempts/backoff/events, honors cancellation, and leaves task
  reconciliation to bounded `getTask` polling.
- [x] Added a fail-then-reconnect privacy-safe fixture. TypeScript SDK tests
  passed 81/81; the complete release gate passed 125 suites; lint passed; and
  the production build generated all 176 routes.
- [ ] Automatic durable task subscriptions, replay semantics, and production
  transport disconnect UAT remain outside the local adapter boundary.

## 2026-10-22 cross-language MRTR metadata checkpoint

- [x] Go and .NET now expose `RecordProtocolResult` alongside their existing
  protocol-signal hooks. The helpers emit only allowlisted result/task
  discriminators and bounded input-request/input-response counts; arbitrary
  result content, input values, and unknown fields are never queued.
- [x] Go source tests cover redaction and bounds; the release contract checks
  both source implementations and their onboarding documentation. The complete
  JavaScript release gate passed 125 suites, lint passed, and the production
  build generated all 176 routes.
- [x] Hosted TrackMCP CI run `39764337666` passed the Go, .NET, and web lanes
  for commit `4c16069`. App Runner deployment run `39764337676` then completed
  successfully, including rollout, read-only production smoke, and redacted
  evidence upload. This closes compiler/deployment evidence for the source
  change; full cross-transport MRTR fixtures and production UAT remain open.

## 2026-10-22 cross-language malformed-metadata hardening checkpoint

- [x] The .NET `RecordProtocolResult` helper now ignores malformed JSON
  metadata rather than throwing. Allowlisted discriminators and booleans are
  parsed defensively, while bounded counts and metadata-only payloads remain
  unchanged. The source contract explicitly covers the fail-closed parser
  boundary.
- [x] Local cross-language contract tests passed 3/3; the complete release
  gate passed 125 suites; lint passed; and the production build completed
  successfully. The fix was pushed as `078d3bc` without changing a package
  version.
- [x] Hosted TrackMCP CI run `39767331389` passed. App Runner deployment run
  `39767331379` completed successfully; its read-only production smoke,
  runtime-safety audit, and redacted evidence uploads all completed
  successfully. This verifies deployment execution for the source fix; it does
  not close the separately documented authenticated production UAT gates.

## 2026-10-22 public-claim reconciliation checkpoint

- [x] Re-ran the public truth and navigation contracts against the current
  source: P0 truth (9/9), docs navigation (3/3), site-wide CTA/link audit
  (4/4), SEO foundation (5/5), and release-scope audit (2/2) all passed.
  These checks verify that public pages label example data, qualify partial or
  planned behavior, expose canonical documentation destinations, and avoid
  placeholder/hash CTAs.
- [ ] Rendered production browser inspection and authenticated dashboard UAT
  remain separate evidence gates; source contracts do not substitute for
  those runtime checks.

## 2026-10-24 readiness reconciliation — Setup, privacy, and deployment evidence

- [x] Setup now exposes the active connection-key service/environment scope and
  warns when the latest event labels do not match it (`242cc44`). The API
  remains secret-free and workspace-scoped.
- [x] Setup provides direct, pointer-enabled documentation paths for the Go and
  .NET source SDKs (`d8eb7ca`) and for the customer-owned Authentication/OAuth
  boundary (`56c4072`). The UI does not imply NuGet publication or TrackMCP
  OAuth token issuance/exchange.
- [x] Setup privacy controls link to the bounded privacy reference and expose
  explicit pointer affordances for export and review-only deletion
  (`d095859`). Disabled deletion submission is visibly non-clickable.
- [x] Each milestone passed the dashboard contracts (58/58), docs navigation
  contracts (4/4 where applicable), lint, the 128-suite release gate, and a
  176-route production build. Hosted Go/.NET/web checks passed for each PR;
  exact-SHA App Runner deployments `40073105217`, `40074149294`, and
  `40075157033` passed health, read-only smoke, runtime-safety, and redacted
  evidence checks.
- [ ] Credentialed two-workspace UAT, production key lifecycle and
  cross-workspace negative authorization, migration-history/rollback evidence,
  repeated worker freshness/SLO observations, and
  authenticated protocol interoperability remain explicit external gates.
- [ ] Protocol-matrix rows marked Partial or Unsupported remain so until their
  documented production/interoperability evidence exists; no UI or release
  note treats local fixtures as proof of those gates.

## 2026-10-24 Go runtime privacy smoke checkpoint

- [x] Added a dependency-free Go runtime smoke harness using a local fake
  ingest server. It exercises the actual HTTP flush path, inbound protocol
  signal direction, catalog identity hashing, and transport failure metadata.
- [x] The harness asserts that private catalog names, URIs, and cursors never
  cross the serialized event boundary. Hosted Go CI now runs both `go test
  ./...` and the smoke harness.
- [x] The cross-language contract requires the Go smoke source and the local
  128-suite release gate plus lint passed.
- [ ] Go transport-specific production UAT and the remaining partial protocol
  rows remain external evidence gates.
- [x] Hosted TrackMCP CI run `39768614817` passed the Go, .NET, web, CLI,
  Python, and packed-consumer lanes for the ledger checkpoint. No package
  publication or SDK version change was triggered.
- [x] The follow-up ledger commit `6baf1cc` also passed the complete hosted
  matrix in run `39769193207`; the release train remains intentionally
  unpublished because no SDK source or public API changed.

## 2026-10-22 Founder OS PDF tab-model reconciliation

- [x] The original 134-page Founder OS PDF defines six core analytical tabs:
  Who's Using It, What They're Doing, Resources & Prompts, The Journey, Did
  It Work, and What's Broken. The current dashboard exposes those same six
  analytical surfaces under the business-friendly labels, while Overview,
  Evidence, and Setup remain utility surfaces.
- [x] This resolves the suspected Journey drift: Journey is part of the
  original product specification, not an unplanned extra tab. No removal or
  renaming is warranted; future work should focus on parity of the specified
  journey evidence and its documented caveats.

## 2026-10-22 bounded Journey funnel checkpoint

- [x] The Journey surface now includes a bounded top-path funnel derived from
  observed interaction prefixes. It reports step reach and share without
  exposing identifiers, payloads, or raw customer content, and explicitly does
  not classify a missing next step as abandonment.
- [x] Journey/API and dashboard contracts passed; the complete local release
  gate passed 125 suites, lint passed, and the production build passed. The
  source change was pushed as `a6c3525` without a package version change.
- [x] Hosted CI for `a6c3525` passed and App Runner deployment `39770050297`
  completed successfully. Authenticated production Journey UAT remains a
  separate external evidence gate.

## 2026-10-22 Journey stall-retry checkpoint

- [x] The Journey surface now exposes bounded stall-to-retry evidence by
  observed step. It distinguishes an observed retry from “No retry observed”
  and never infers abandonment from missing continuation data.
- [x] Local Journey/dashboard contracts, the 125-suite release gate, lint, and
  production build passed. The source change was pushed as `408ea09` without
  a package version change.
- [x] Hosted CI run `39771313664` passed and App Runner deployment
  `39771313720` completed successfully. Authenticated production Journey UAT
  and cross-transport retry fixtures remain separately documented gates.

## 2026-10-24 Python notification boundary and transport-gate reliability checkpoint

- [x] The official Python middleware now classifies inbound progress,
  cancellation, and tools/resources/prompts list-change notifications through
  the metadata-only protocol-signal path. Notification parameters are not
  retained, and direction is explicit (`client_to_server`). A regression test
  covers the private request/reason/progress values.
- [x] The TypeScript SDK transport-consumer fixture now waits for bounded
  Stdio/SSE lifecycle evidence instead of relying on fixed short sleeps. This
  removes a Node process-scheduling race without changing runtime behavior or
  weakening the failure assertions.
- [x] Python SDK suite passed 27/27, TypeScript SDK suite passed 85/85,
  package-consumer gate passed for TypeScript/CLI/Python, and lint passed.
- [x] Python SDK suite passed 28/28 after the compatibility-wrapper fix, and
  the complete local release gate passed 128 suites. Hosted CI and exact-SHA
  App Runner deployment for the preceding Go smoke milestone also passed.
- [ ] Transport-specific credentialed production UAT and the remaining partial
  protocol rows remain required external evidence gates.

## 2026-10-24 Python catalog payload privacy checkpoint

- [x] Removed raw tool names, descriptions, and schemas from Python
  `tools/list` event payloads in both the official middleware and the legacy
  compatibility wrapper. Local in-memory catalog metadata remains available
  for same-process tool-quality enrichment; serialized telemetry is now
  hash/count-only as documented.
- [x] Python regression coverage asserts raw catalog markers are absent while
  SHA-256 identity hashes remain present. Python passed 28/28, the complete
  release gate passed 128 suites, and lint passed.
- [ ] Authenticated production privacy UAT and the remaining partial protocol
  rows remain external evidence gates.

## 2026-10-24 TypeScript client catalog payload privacy checkpoint

- [x] The Node transport observer now keeps catalog metadata local for tool-call
  enrichment but emits only bounded catalog kind, count, and identity hashes.
  Raw `tools/list`, `resources/list`, resource-template, and prompt catalog
  names, descriptions, schemas, URIs, cursors, and result bodies are no longer
  serialized in catalog event payloads.
- [x] TypeScript regression coverage asserts that private catalog markers do not
  cross the ingest boundary while the bounded count and SHA-256 identity hash
  remain available. The TypeScript SDK suite passed 85/85, the full local
  release gate passed, and lint passed.
- [ ] Hosted PR checks, post-merge main checks, and authenticated production
  privacy UAT remain required evidence gates for this milestone.

## 2026-10-24 Python runtime boundary smoke checkpoint

- [x] Added `packages/python-sdk/smoke.py`, a dependency-free local HTTP
  fixture that exercises the real Python SDK flush path for protocol direction,
  catalog hash/count metadata, and transport failure observations.
- [x] The smoke asserts private catalog names, URIs, and cursors never cross
  the serialized ingest boundary. Hosted CI now runs the Python smoke beside
  the Go and .NET runtime harnesses.
- [x] The full local release gate passed 128 suites, lint passed, and the
  176-route production build passed after the parity harness was added.
- [ ] Authenticated production transport UAT and cross-language exporter parity
  against a real customer server remain external evidence gates.

## 2026-10-24 exact-SHA App Runner rollout checkpoint

- [x] App Runner workflow `40117202718` deployed commit
  `b7685e6cc38b37b132aa0cfbb7a8f10a19e864c7` and completed successfully at
  `2026-10-24T17:48:13Z`; its release gate, immutable image-digest check,
  deployment wait, read-only production smoke, and runtime-safety flag audit
  all completed successfully.
- [x] This closes deployment evidence for the candidate only. Authenticated
  two-workspace UAT, production key lifecycle, and transport-specific protocol
  interoperability remain open evidence gates.

## 2026-10-24 authenticated-smoke provenance checkpoint

- [x] The manual authenticated production smoke workflow now accepts an
  optional immutable `release_ref`, validates a full 40-character commit SHA,
  fetches and checks out that exact revision, and records the resolved SHA in
  the job environment before running the read-only checks.
- [x] Workflow and smoke contract tests pass; the full release gate passes 128
  suites, lint passes, and the 176-route production build passes.
- [ ] Credentialed production execution remains external: repository secrets
  are still required before the workflow can verify two-workspace authorization
  and key lifecycle behavior against the deployed origin.

## 2026-10-24 authenticated-smoke host-boundary checkpoint

- [x] The credentialed smoke now rejects arbitrary HTTPS origins and permits
  only the canonical `app.trackmcp.com` host or an AWS App Runner hostname.
  This prevents an accidental manual-dispatch URL from receiving production
  keys while preserving the documented direct-origin verification path.
- [x] The smoke contract asserts the host boundary; credentialed execution and
  two-workspace/key-lifecycle evidence remain external until repository secrets
  are configured.

## 2026-10-24 authenticated-smoke artifact provenance checkpoint

- [x] Redacted authenticated-smoke reports now include the resolved immutable
  release SHA (or explicit `null` when no workflow SHA is supplied), allowing
  evidence artifacts to be verified independently of the GitHub run UI.
- [x] The report remains secret-free; focused smoke/workflow contracts cover the
  provenance field and the existing 128-suite, lint, and build gates remain the
  release evidence baseline.

## 2026-10-24 authenticated-smoke key-lifecycle gate checkpoint

- [x] The manual authenticated smoke now requires a revoked-key secret and
  always verifies HTTP 401/403 negative authentication. A run can no longer
  pass while silently omitting revocation evidence.
- [x] Workflow and source contracts cover the mandatory revoked-key path;
  disposable credentials remain external and are not stored in the repository.

## 2026-10-26 onboarding interaction and deployment checkpoint

- [x] The dashboard onboarding checklist now gives every actionable control an
  explicit pointer affordance, including completion, dismissal, key creation,
  setup-command copy, and event verification. Disabled controls expose the
  not-allowed cursor state.
- [x] The accessibility contract now protects these onboarding affordances;
  the focused contract passed, lint passed, and the 177-route production build
  passed before merge.
- [x] PR #503 merged as `bb82531b08b45e098b7c436f39fa7e57dbb550c8` after the
  web/JavaScript, Go, and .NET hosted checks passed. App Runner workflow
  `40283712842` completed successfully on rerun; production smoke artifact
  `12632674955` and runtime-flags artifact `12634200409` were uploaded.
- [ ] The first deployment attempt returned a transient HTTP 503 at the root
  smoke check and was not accepted. The rerun passed; continue monitoring
  freshness, credentialed lifecycle, and transport-specific UAT gates below.

## 2026-10-26 first-connection guide coverage checkpoint

- [x] The first-connection checklist now links directly to the TypeScript,
  Python, Go, and .NET SDK guides, plus OpenTelemetry, MCP protocol, and
  privacy-reference documentation. A user no longer has to infer which SDK
  or telemetry path to choose from a TypeScript-only CTA.
- [x] Accessibility and documentation navigation contracts assert all six
  setup destinations. The local release gate passed 136 suites, lint passed,
  and the 177-route production build passed before merge.
- [x] PR #506 merged as `06ab99a20b0ba7936b69bf7e6b8beed8f36ccb42` after hosted
  web/JavaScript, Go, and .NET checks passed. App Runner workflow `40288271759`
  completed successfully; production smoke artifact `12635352941` and
  runtime-flags artifact `12635138813` were uploaded.
- [ ] This closes setup discoverability, not the external pilot-owner,
  backup/PITR, privacy-acceptance, or sustained-worker-freshness gates.

## 2026-10-26 visible OpenTelemetry setup checkpoint

- [x] The primary Setup “Connect the server” panel now exposes a visible
  OpenTelemetry setup-guide CTA. Collector users no longer need to expand the
  secondary connection-methods section to find the OTLP path.
- [x] Dashboard contracts passed 62/62, documentation navigation passed, the
  local release gate passed 136 suites, lint passed, and the 177-route build
  passed before merge.
- [x] PR #508 merged as `523cd88d5d09919fc9d21bb59a076f4c5f9d7940` after all
  hosted language checks passed. App Runner workflow `40290695604` completed
  successfully on rerun; production smoke and runtime-flags evidence were
  uploaded for the deployed SHA.
- [ ] The first smoke attempt timed out and was rejected; the rerun passed.
  Continue treating sustained worker freshness and external pilot-owner gates
  as open until their own evidence is accepted.

## 2026-10-26 Setup info-hint cleanup checkpoint

- [x] Server name, environment, scoped-key, service-scope, and
  environment-scope explanations now live behind accessible `i` hints beside
  the relevant controls. The Setup panel is less verbose without removing the
  safety/privacy meaning of each field.
- [x] Dashboard contract coverage increased to 63 tests; lint, the 177-route
  production build, and the full 136-suite release gate passed before merge.
- [x] PR #510 merged as `b89f1f84ac828d0210468f11a7a92e5e55990320` after hosted
  web/JavaScript, Go, and .NET checks passed. App Runner workflow `40294198763`
  completed successfully on rerun and verified the deployed runtime.
- [ ] The first hosted smoke attempt timed out and was rejected; the rerun is
  the accepted deployment evidence. External pilot-owner, backup/PITR,
  privacy-acceptance, and worker-freshness gates remain open.

## 2026-10-26 OpenTelemetry documentation CTA checkpoint

- [x] The public OpenTelemetry guide now gives users a direct, authenticated
  Dashboard → Setup link and a native TypeScript SDK alternative at the point
  where they choose an integration path. Both actions have explicit pointer
  and keyboard-focus affordances.
- [x] The OTEL docs contract now protects those destinations and labels;
  documentation navigation, lint, and the 177-route production build passed
  before merge.
- [x] PR #512 merged as `ffb81d3542826e1ab9e01ed5a35f5ea09400d851` after the
  hosted web/JavaScript, Go, and .NET checks passed. App Runner workflow
  `40297655303` completed successfully; production smoke artifact
  `12639029077`, runtime-flags artifact `12639342199`, and host artifact
  `12639378231` were uploaded for the same immutable SHA.
- [ ] This closes the documentation-to-Setup handoff only. External
  pilot-owner, backup/PITR, privacy-acceptance, and sustained worker-freshness
  gates remain open.

## 2026-10-26 refresh-worker backlog recovery checkpoint

- [x] The latest worker health evidence showed a real backlog rather than an
  analytics-only presentation issue: the pre-change run processed 104 jobs but
  still reported approximately 5.8 hours of queue lag. PR #528 increased the
  scheduler from five to ten independently bounded concurrent lease requests;
  the application deadline, skip-locked claim boundary, redacted summary, and
  failure/timeout semantics were unchanged and covered by workflow contracts.
- [x] PR #528 merged as `31c3dd5beed17cf5f226ce90ca1cc08b8113132a` after the
  hosted Go, .NET, and web/JavaScript checks passed. The post-merge worker run
  `40321051841` completed successfully and uploaded artifact
  `12649012655`: ten batches, zero remaining jobs, zero retryable/failed
  results, `max_queue_lag_ms: 0`, and `freshness_slo: no_backlog_observed`.
- [ ] This is a fresh recovery observation, not proof of a permanently healthy
  scheduler. Continue the recurring health monitor and retain the worker SLO
  as open until repeated scheduled samples remain within the pilot budget.

## 2026-10-26 durable analytics write-path checkpoint

- [x] The guarded App Runner workflow now enables durable semantic-fact writes
  only after exact runtime and schema confirmations. It preserves the full
  service configuration and fails closed unless distributed Supabase rate
  limiting remains enabled. Workflow `40322891985` completed successfully;
  redacted artifact `12650520660` records `fact_writes=true` and
  `rate_limit_mode=supabase`.
- [x] A bounded production first-ingest smoke (`40323457545`) accepted one
  metadata-only event, the ten-batch refresh worker (`40323571185`) completed
  successfully, and the authenticated read-only smoke (`40323679620`) passed
  37 tenant/privacy checks. A read-only Supabase query then reported 32,771
  semantic facts with latest `observed_at=2026-10-26 12:36:49+00`.
- [x] This proves the deployed ingest → refresh → durable semantic-fact path
  is active. It does not turn missing explicit business outcomes into success,
  and it does not close the remaining protocol interoperability or release
  owner gates.

## 2026-10-27 full release-gate audit checkpoint

- [x] A fresh `npm run test:release-gate` run from the current web workspace
  passed all 137 suites. This re-verifies the privacy, tenant-isolation,
  protocol, dashboard, documentation, package, deployment, and integration
  contract families after the backup-evidence ledger merge.
- [x] Focused documentation navigation, protocol-matrix, version-alignment,
  package-release, package-consumer, and publish-workflow checks also passed.
- [ ] This is local verification evidence only. It does not close the three
  remaining operator/release-owner queue items (`020`, `157`, `260`) or the
  explicitly external credentialed UAT, scheduler-sample, and protocol
  interoperability gates.

## 2026-10-27 Supabase region evidence refresh

- [x] A fresh signed-in production-project inspection of Supabase Settings →
  Infrastructure confirmed the primary database region as **East US (North
  Virginia), `us-east-1`**. It also showed the Free plan, no read replicas, and
  approximately 0.51 GB used of the displayed 8 GB storage allocation.
- [ ] This closes the region fact for queue item `157` only. The Free-plan
  backup/PITR limitation, restoration contact, and tested recovery reference
  remain unresolved and are still required for operator acceptance.

## 2026-10-27 Supabase backup limitation recheck

- [x] A fresh signed-in inspection of Database → Backups explicitly displayed
  that the Free Plan does not include project backups. The Point-in-Time
  Recovery route explicitly displayed that PITR is a Pro Plan add-on starting
  at $100/month. No restore point, backup artifact, or recovery rehearsal was
  available in the current plan.
- [ ] This confirms an external infrastructure limitation; it does not close
  queue item `157`. The release owner must either accept the documented
  recovery limitation with an owner/runbook or move the project to a plan with
  tested backup/PITR coverage.

## 2026-10-27 production build audit checkpoint

- [x] A fresh `npm run build` from the current web workspace compiled the
  production bundle, completed TypeScript, and generated all **177/177**
  static pages without route-validation or prerender errors.
- [ ] Build success verifies the artifact only; it does not replace hosted
  deployment, credentialed UAT, scheduler freshness, backup/recovery, or
  release-owner acceptance evidence.

## 2026-10-27 sampling and elicitation protocol-boundary audit

- [x] Audited the TypeScript modern client against the remaining protocol
  matrix rows. Sampling and elicitation are currently observed as bounded
  metadata/family outcomes; the client intentionally remains read-only and
  does not accept server-initiated user-input requests.
- [ ] Full sampling/elicitation support requires a bidirectional transport
  request-handler contract, consent and cancellation semantics, privacy-safe
  lifecycle persistence, and authenticated UAT. Those are external protocol
  and product decisions, not a safe local helper that can be added without
  changing the adapter’s privacy boundary; the rows remain explicitly Partial.

## 2026-10-27 cross-language artifact validation checkpoint

- [x] PR #591 merged as `7a8d144`. Hosted CI now runs `go vet ./...` and builds
  a reviewed `.nupkg` with `dotnet pack` for the .NET SDK. The package metadata
  is explicit and the artifact is validated without publishing it to NuGet.
- [x] The PR’s Go, .NET, and web checks passed; local package workflow,
  nonpublished-SDK, full release-gate (137 suites), lint, and 177-page build
  checks passed before merge.
- [ ] Go/.NET registry publication remains intentionally unclaimed and still
  requires an approved release train, registry credentials, and publication
  verification before it can be treated as a customer-facing package.

## 2026-10-27 authenticated Setup browser refresh

- [x] A fresh signed-in production dashboard inspection rendered the Setup
  route with workspace selection, data-source controls, stale-ingestion
  disclosure, scoped connection-key controls, TypeScript/Python/Go/.NET setup
  paths, OpenTelemetry handoff, MCP tester handoff, account-identity guidance,
  privacy export/deletion controls, and the collapsed privacy/connection
  detail sections. Secret values remained redacted; no key was copied or
  mutated during this inspection.
- [ ] This confirms authenticated Setup discoverability only. It does not
  close disposable key create/use/rotate/revoke UAT, which still requires a
  bounded write-enabled test with a disposable key and authenticated API
  evidence.

## 2026-10-27 scheduler deployment recovery checkpoint

- [x] Commit `3746a33` removes the optional CloudWatch Logs metric-filter and
  explicit log-group resources that the current GitHub OIDC deploy role could
  not create (`logs:DescribeMetricFilters` was denied). The scheduler keeps
  emitting a bounded `refresh_scheduler_result` marker for scheduled success;
  metric projection is intentionally external until that role is granted the
  required permissions.
- [x] The full release gate passed **143 suites** after the change. Focused
  scheduler handler, template, health-report, and workflow contract tests also
  passed.
- [x] GitHub Actions run `40448579066` completed successfully from
  `3746a33`. Its redacted artifact `12709257776` records four recent Lambda
  invocations, zero errors, five scheduler log streams, and the deployed
  CloudFormation outputs (function, schedule, DLQ, and alarms).
- [ ] This proves AWS scheduler deployment and Lambda invocation health, not
  three end-to-end scheduled-success metric samples. The end-to-end cadence
  gate remains pending until an approved log/metric projection is available.

## 2026-10-27 scheduler log-evidence checkpoint

- [x] Commit `9299fea` adds a privacy-bounded CloudWatch Logs count query for
  the non-sensitive scheduled-success marker and distinguishes an unavailable
  projection from a real zero count in the health report.
- [x] Health workflow `40449251681` completed successfully. It proved the AWS
  Lambda cadence gate with 4 invocations, 0 errors, and 2 metric datapoints;
  no log payloads were retained or printed.
- [ ] The same run recorded `cloudwatch_log_filter_unavailable`: the current
  OIDC role cannot query the Lambda log events. The end-to-end scheduled-success
  gate therefore remains pending until `logs:FilterLogEvents` (or an approved
  equivalent metric projection) is granted. This is an explicit infrastructure
  permission boundary, not an implementation claim.

## 2026-10-27 scheduler health IAM handoff

- [x] Added the reviewed least-privilege policy artifact
  `docs/aws/TrackMCPRefreshHealthLogReadPolicy.json`. It grants only
  `logs:DescribeLogStreams` and `logs:FilterLogEvents` on the scheduler Lambda
  log-group prefix and grants no writes, deletion, secret access, or Lambda
  mutation. Contract coverage protects the exact scope.
- [ ] Applying the policy remains an AWS control-plane action. The available
  native Chrome session is currently signed out, so no IAM mutation was
  performed. After re-authentication, attach the artifact to
  `GitHubActionsDeployRole` and rerun the health workflow; until then the
  end-to-end cadence gate remains pending.

## 2026-10-27 bounded health-window production evidence

- [x] Health workflow `40450412687` completed successfully from the current
  mainline. Its redacted artifact reports 8 retained samples but only 2
  current-window samples (`evaluation_window_ms: 3600000`), 0 current failed
  runs, 1 current freshness breach, and `minimum_samples_not_met`.
- [x] This confirms historical samples remain visible for audit without
  poisoning the current operational classification. AWS invocation cadence is
  proven (4 invocations, 0 errors); the scheduled-worker and end-to-end marker
  gates remain pending exactly as documented.

## 2026-10-27 production migration-history audit

- [x] Read-only SQL-editor inspection of production `information_schema` found
  the application migration ledger at `public.trackmcp_migration_execution`
  (the Supabase-managed `supabase_migrations.schema_migrations` relation is
  not present in this project).
- [x] The production ledger currently contains one application row:
  `20261025000001_migration_execution_ledger`, applied at
  `2026-10-25 13:23:19.15742+00`, with release SHA
  `d0751181abed22d2f97f5d6458d20f48598ff0e5`.
- [x] The repository currently contains 39 SQL migration files, so this
  result is evidence for the application ledger migration only; it is not
  evidence that every repository migration has been applied to production.
- [ ] A complete migration parity/replay check remains an explicit release
  gate. It requires the reviewed migration runner or a credentialed,
  read-only schema-diff procedure that can safely compare each migration’s
  expected object contract with production without executing arbitrary DDL.

## 2026-10-27 migration parity postflight added

- [x] Added `supabase/manual/founder-os-migration-parity-postflight.sql`, a
  read-only production query that carries the complete 39-file repository
  migration manifest, reports each recorded ledger row, and returns an explicit
  `parity_complete` boolean plus missing-row count.
- [x] Added a release-gate contract that derives the repository migration list
  and fails if either SQL manifest copy drifts. The SQL is also checked for
  write statements and for explicit missing-parity reporting.
- [ ] The postflight improves evidence quality but does not itself execute
  migrations or claim parity. Production still needs the reviewed SQL run and
  operator interpretation of any missing rows.

## 2026-10-27 production migration parity result

- [x] Ran the bounded read-only parity summary in the authenticated Supabase
  production SQL editor. The application ledger returned `recorded_count=1`,
  `timestamped_count=1`, and `release_sha_count=1`; the sole row is the
  `20261025000001_migration_execution_ledger` migration already recorded in
  the earlier postflight.
- [x] Compared with the 39-file repository manifest: 38 migrations are not
  represented in the application execution ledger. This is a concrete
  `parity_complete=false` result, not a deployment claim or an instruction to
  replay migrations automatically.
- [ ] The 38 missing ledger rows require reviewed evidence that those schema
  changes are present (or a separately approved, additive replay plan) before
  the migration-parity release gate can close. No production write was made.

## 2026-10-27 production required-table postflight result

- [x] A separate read-only production query checked the 24 required Founder OS
  application tables listed by the complete audit: `required_count=24`,
  `present_count=24`, `missing_count=0`.
- [x] This is strong schema-object evidence that the currently required table
  surface exists in production, while remaining deliberately distinct from
  migration-history parity. It does not prove every column, index, function,
  RLS policy, constraint, or migration release hash is reconciled.
- [ ] Run the complete column/index/function/RLS/integrity postflight and retain
  its result before converting the 38-row ledger gap into an accepted parity
  exception or an approved replay plan.

## 2026-10-27 production schema integrity postflight result

- [x] Read-only Supabase production checks found all 23 required indexes and
  all 4 required worker/alert functions (`23/23` and `4/4`).
- [x] The 21 service tables in the RLS audit all have RLS enabled, deny
  `anon` SELECT, and deny `authenticated` SELECT at the table privilege layer
  (`21/21/21`, with no missing service table in the query).
- [x] The four named integrity constraints are present (`4/4`), and the
  aggregate invalid-row check returned `0` across attribution, redemption
  hashes, deletion-batch bounds, and account-identity pairs.
- [x] These results close the current column/index/function/RLS/constraint/
  integrity evidence gap for the audited objects. They do not close migration
  history parity: 38 repository migration rows remain absent from the
  application ledger and still require reviewed evidence or an approved replay
  plan.
- [x] The hash-only catalog entity-read postflight also returned
  `invalid_catalog_entity_reads=0`; every checked row has a bounded SHA-256
  identity, an allowed catalog kind, and a source event reference.

## 2026-10-27 first-ingest edge-path correction

- [x] Corrected the manual first-ingest workflow default from the
  Cloudflare-fronted `app.trackmcp.com` origin to the recorded direct App
  Runner origin `i95pzq2xh7.ap-south-1.awsapprunner.com`. The prior public
  edge path had returned HTTP 403 before the application during a disposable
  ingest attempt, so it could not provide meaningful write-gated evidence.
- [x] Added a workflow contract that requires the direct App Runner default
  and rejects regression to the blocked public edge fallback. The workflow
  remains manual, disposable-key-gated, trusted-host-only, and redacted.
- [ ] This makes the smoke runnable; it does not claim first-ingest success
  until the operator supplies the dedicated disposable production key secret
  and the workflow produces a passing artifact.

## 2026-10-27 transport-smoke edge and target-boundary correction

- [x] Corrected the manual Streamable HTTP/SSE production smoke default to the
  same direct App Runner origin. The previous `app.trackmcp.com` default was
  vulnerable to the same Cloudflare 403 edge block and could not validate
  transport telemetry.
- [x] Added trusted-host validation to the transport smoke itself; supplied
  targets are now limited to the canonical TrackMCP hosts or an AWS App Runner
  hostname, with credentials, query strings, and fragments rejected before a
  secret is sent.
- [x] Added workflow/source contracts for the direct-origin default and target
  boundary. The smoke remains manual, metadata-only, and secret-gated.
- [ ] Customer-owned endpoint interoperability, transport-owned reconnect, and
  production execution still require a disposable transport key and a passing
  redacted workflow artifact.

## 2026-10-27 authenticated-workflow safety correction

- [x] Updated the authenticated read-only smoke and write-gated key-lifecycle
  workflows to default to the direct App Runner origin instead of the
  Cloudflare-fronted public edge.
- [x] Added the same trusted-host check to the key-lifecycle harness and made
  the workflow require an explicit boolean `confirm_write` dispatch input
  before it can pass the mutation authorization values to the script. A
  configured secret set can no longer trigger rotation/revocation merely by
  dispatching the workflow with its default options.
- [x] Added contracts for the direct origin and explicit write confirmation.
- [ ] These changes improve safety and operability; they do not claim
  authenticated UAT or key-lifecycle success until a disposable, approved
  workflow run produces redacted evidence.

## 2026-10-27 public-pilot-smoke target-boundary correction

- [x] The credential-free/opt-in pilot smoke now rejects arbitrary HTTPS
  targets before it performs its public, authenticated, or write-enabled
  checks. It accepts only `trackmcp.com`, `app.trackmcp.com`, or an AWS App
  Runner hostname, matching the other production harnesses.
- [x] Added the source contract for this target boundary. Credentials and
  write-enabled test material cannot be redirected to an unrelated HTTPS
  service through `TRACKMCP_SMOKE_BASE_URL`.
- [ ] Deployment-origin runtime identity and any write-enabled production
  result still require their own hosted evidence; target validation alone is
  not a smoke pass.

## 2026-10-27 active-release truth reconciliation

- [x] Reconciled the active external-gate register, pilot release record, and
  readiness snapshot to the current repository source `ba19661`.
- [x] Recorded the latest local verification as 144 release-gate suites,
  passing lint, a 177-route production build, and `git diff --check`.
- [x] Kept the deployed runtime separate: immutable `4efa2e1` remains the
  latest verified App Runner deployment; documentation-only postflight commits
  are not presented as deployed behavior.
- [x] Updated the external-gate contract to assert the current baseline while
  preserving historical 143-suite and prior-SHA evidence.
- [ ] This is documentation/test-contract reconciliation only. It does not
  close release-owner approval, recovery posture, privacy acceptance, or any
  credentialed production UAT gate.

## 2026-10-27 bounded stdio launcher milestone

- [x] Added `npx @trackmcp/cli proxy -- <command>` as a shell-free stdio
  launcher for line-delimited JSON-RPC MCP servers.
- [x] The launcher forwards child traffic unchanged while emitting only bounded
  method/direction/transport metadata; request parameters, result bodies,
  identifiers, and keys never enter telemetry.
- [x] Added tests for command-boundary validation, HTTPS-only ingestion,
  forwarding, privacy suppression, missing-key rejection, and fail-open
  telemetry delivery.
- [x] Updated CLI, PDF truth-audit, and protocol-matrix documentation to state
  the new bounded local capability and preserve unsupported hosted proxy,
  reconnect/replay, OAuth, HTTP/SSE, and durable-delivery boundaries.
- [ ] Hosted proxy behavior, transport-owned reconnect/replay, and authenticated
  production stdio UAT remain separate evidence gates.

## 2026-10-27 acceptance-matrix truth reconciliation

- [x] Updated the first-100 acceptance matrix to identify repository source
  `ba19661` while retaining immutable deployed runtime `4efa2e1`.
- [x] Added a contract test requiring the matrix to distinguish source-only
  postflight commits from deployed behavior.
- [ ] The matrix remains HOLD; this change does not close any owner or
  credentialed production gate.

## 2026-10-28 cross-language MRTR parity verification

- [x] Committed the bounded Python, Go, and .NET MRTR metadata parity as
  `ae025bcb` and pushed it to `main`.
- [x] Local verification passed the complete **145-suite** release gate,
  including the Python SDK's 40-test native suite and the protocol, privacy,
  tenant-isolation, package-consumer, and production-workflow contracts.
- [x] Hosted TrackMCP CI run `40610135088` completed successfully for the
  web/JavaScript, Go, and .NET lanes; the hosted lanes provide the Go/.NET
  compilation and smoke evidence unavailable in the local environment.
- [ ] This closes SDK exporter metadata parity only. Cross-transport MRTR
  lifecycle fixtures, authenticated production UAT, deployment identity, and
  release-owner approval remain open gates.

## 2026-10-28 durable MRTR read-model parity

- [x] The refresh worker now selects the validated MRTR linkage columns and
  the semantic-fact projection retains only the SHA-256 request-state hash,
  allowlisted interaction source, and bounded retry event identifier.
- [x] Added privacy regression coverage for raw request-state/response
  suppression and a refresh-column regression test; the targeted suite passed
  30 tests and the full local release gate passed 145 suites.
- [x] Hosted TrackMCP CI run `40610886397` passed web/JavaScript, Go, and .NET;
  App Runner deployment run `40610886407` also passed rollout, production
  smoke, immutable release identity, and runtime-safety checks.
- [ ] This is verified source/deployment read-model parity only. It does not
  close cross-transport lifecycle fixtures, authenticated production UAT, or
  release-owner approval gates.

## 2026-10-28 MRTR dashboard evidence milestone

- [x] Analytics now matches request/response observations through the explicit
  interaction hash, request-state hash, or bounded retry link retained in the
  durable semantic-fact projection. Matching remains workspace-scoped and
  window-bounded.
- [x] The Capabilities dashboard now renders the previously hidden `Matched`
  protocol-outcome column and a concise MRTR linkage panel with request-state,
  interaction, retry-link, and matched-pair counts. Only counts and the
  evidence limitation are returned; raw hashes, retry IDs, request state, and
  response values remain excluded.
- [x] The focused analytics/dashboard tests and the complete local **145-suite**
  release gate passed on the source tree.
- [ ] Hosted CI, immutable deployment identity, authenticated production UAT,
  cross-transport lifecycle fixtures, and release-owner approval remain open;
  this milestone does not claim full MRTR conformance or pilot readiness.

### 2026-10-28 hosted MRTR dashboard verification

- [x] TrackMCP CI run `40612339540` passed the web/JavaScript, Go, and .NET
  lanes for source `19272b5b`.
- [x] App Runner deployment `40612339539` passed rollout, production smoke,
  immutable release identity, and runtime-safety checks for the same source.
- [x] Authenticated production smoke `40613170713` passed against the deployed
  candidate, confirming the authenticated read path after deployment.
- [ ] Cross-transport MRTR lifecycle fixtures, customer-owned endpoint UAT,
  privacy acceptance, and release-owner GO/NO-GO remain open. The product
  truth boundary remains Partial for MRTR; no full-conformance claim is made.

### 2026-10-28 MRTR transport evidence projection

- [x] The analytics read model now preserves only the validated transport
  label from durable semantic facts and emits bounded per-transport MRTR
  lifecycle counts for `stdio`, `streamable_http`, `sse`, `custom`, and
  `unknown`.
- [x] The Capabilities dashboard renders a transport-coverage table alongside
  family outcomes and the privacy-safe linkage summary. It does not show
  hashes, event IDs, request state, response values, or transport payloads.
- [x] Analytics fixtures cover request/response matching for all four supported
  transports; the focused suite passed **91 tests** and the full local release
  gate passed **145 suites**.
- [ ] Customer-owned endpoint interoperability, transport-owned reconnect and
  replay behavior, authenticated production MRTR lifecycle UAT, and
  release-owner approval remain open. MRTR remains Partial for pilot claims.

### 2026-10-28 hosted MRTR transport verification

- [x] TrackMCP CI `40613570155` passed all web/JavaScript, Go, and .NET lanes.
- [x] App Runner deployment `40613570183` passed rollout, production smoke,
  immutable release identity, and runtime-safety checks.
- [x] Authenticated production smoke `40614311671` passed against the deployed
  candidate; refresh-health run `40614305812` also passed.
- [ ] Customer-owned endpoint interoperability, transport-owned reconnect and
  replay semantics, authenticated MRTR lifecycle UAT, privacy acceptance, and
  release-owner GO/NO-GO remain open. No full MRTR conformance claim is made.

### 2026-10-28 trusted-origin transport UAT

- [x] Production transport smoke `40614861539` passed against the trusted App
  Runner origin, exercising the official TypeScript Streamable HTTP and SSE
  clients with bounded initialization and tool-call metadata.
- [x] The workflow remained metadata-only and uploaded redacted evidence; no
  request/response payloads, credentials, or transport identifiers were
  exposed in the report.
- [ ] This closes trusted-origin transport smoke only. Customer-owned MCP
  endpoints, transport-owned reconnect/replay semantics, cross-language
  transport UAT, and release-owner GO/NO-GO remain open.

### 2026-10-28 disposable first-ingest acceptance

- [x] First-ingest workflow `40614968793` passed against the direct App Runner
  origin using the configured disposable smoke key. The canonical current-time
  event was accepted and the workflow uploaded redacted evidence only.
- [ ] This proves write acceptance for the smoke fixture, not customer-owned
  UAT, dashboard read-back, sustained worker freshness, privacy acceptance, or
  release-owner GO/NO-GO.

### 2026-10-28 first-ingest analytics read-back acceptance

- [x] Source commit `3f5a3ebd` now waits for the configured smoke service to
  appear in `/api/v1/analytics?days=1` with at least one event after the
  accepted write. The check is bounded, metadata-only, and preserves the
  existing redaction boundary.
- [x] The complete local **145-suite** release gate passed, including the
  first-ingest smoke contract.
- [x] Hosted first-ingest workflow `40615210168` passed for the same source
  SHA; redacted evidence artifact `12784483407` was uploaded.
- [ ] This proves disposable transport/read-model acceptance only. It does not
  close customer-owned endpoint UAT, sustained worker freshness, business
  workflow completion, privacy acceptance, or release-owner GO/NO-GO.

### 2026-10-28 refresh-worker recovery checkpoint

- [x] Manual recovery run `40615739450` processed four bounded jobs with four
  successes, zero retryable/failed results, max queue lag `95,785 ms`, and
  `freshness_slo=within_budget`; redacted artifact `12784738884` is retained.
- [x] The run used the terminal/API workflow path and did not expose worker
  secrets or event payloads.
- [ ] This is one healthy checkpoint after scheduled run `40615361849`
  returned four unparseable responses. Sustained cadence, repeated in-budget
  samples, and alerting/recovery proof remain open; this does not close the
  pilot freshness SLO or release-owner GO/NO-GO.

### 2026-10-28 refresh-worker warm-up hardening

- [x] Commit `dce016a9` adds a read-only App Runner health warm-up before the
  four concurrent refresh leases, reducing cold-start/provider 502/503 risk
  without sending worker credentials to the health route.
- [x] The focused workflow contract and complete local **145-suite** release
  gate passed; verification run `40616039422` passed with four successes,
  zero retryable/failed results, no unparseable responses, and
  `freshness_slo=within_budget` (artifact `12784998036`). Hosted TrackMCP CI
  `40616257747` also passed the web/JavaScript, Go, and .NET lanes for the
  reconciled source.
- [ ] This improves transient startup resilience but does not close repeated
  scheduled cadence, sustained freshness SLO, or release-owner GO/NO-GO.

### 2026-10-28 refresh-health evidence checkpoint

- [x] Health workflow `40616155470` completed with an explicit `warning` and
  artifact `12785007710`: historical worker failures/incomplete execution and
  a freshness budget exceedance remain visible, with only `1/3` required
  GitHub scheduled samples.
- [x] AWS evidence in the same report proves four scheduler invocations and
  four end-to-end success markers with zero AWS-reported errors.
- [ ] Sustained application cadence still requires repeated scheduled samples
  and a fresh bounded queue-lag window; this checkpoint does not close the
  pilot freshness SLO or release-owner GO/NO-GO.

### 2026-10-28 repeated refresh recovery checkpoints

- [x] Recovery runs `40616803534` and `40616854993` both passed after the
  warm-up hardening. The first processed four jobs with zero retryable/failed
  results and `freshness_slo=within_budget` (artifact `12785417099`); the
  second observed no backlog with zero failures (artifact `12785083227`).
- [x] Health recheck `40616913256` reports the current bounded maximum queue lag
  as `744,386 ms` and preserves `warning` because only `1/3` GitHub scheduled
  samples are present and the historical scheduled failure remains in-window
  (artifact `12785237813`).
- [ ] This materially improves the current recovery window but does not close
  sustained scheduled cadence, the freshness SLO, or release-owner GO/NO-GO.

### 2026-10-28 OTEL edge-copy reconciliation

- [x] Dashboard Setup, API documentation, and the OpenTelemetry guide now state
  the observed boundary precisely: current SDK delivery and browser-compatible
  requests reach the public edge, while some default automated server-to-server
  user agents can receive an HTML/Cloudflare HTTP 403 before the receiver. An
  HTML 403 is explicitly rejected telemetry, not an accepted span.
- [x] The user-facing guidance points controlled collector verification at the
  trusted App Runner origin and no longer claims that all server-to-server OTEL
  writes are blocked or that SDK delivery is pending an unspecified edge fix.
- [ ] Broad customer-owned collector reachability through the public edge still
  requires an accepted edge policy and credentialed UAT; this wording correction
  does not close that external gate or release-owner GO/NO-GO.

### 2026-10-28 customer-endpoint UAT fixture hardening

- [x] The manual customer-endpoint UAT runner now probes the full bounded
  discovery set: `tools/list`, `resources/list`,
  `resources/templates/list`, and `prompts/list` through the official
  Streamable HTTP client transport.
- [x] Added a release-gate integration fixture that starts an ephemeral
  loopback MCP endpoint and ingest receiver, runs the actual UAT child process,
  verifies metadata-only adapter delivery drains successfully, and checks the
  report for token, key, endpoint-path, and payload suppression.
- [x] The private-target override is explicit, requires a private/loopback
  hostname, and is never enabled by the hosted workflow; production targets
  remain HTTPS-only and restricted to the approved TrackMCP ingest origins.
- [ ] This closes local harness execution evidence only. A real
  customer-owned endpoint run, transport-owned reconnect/replay semantics,
  OAuth/token exchange, and release-owner GO/NO-GO remain external gates.
