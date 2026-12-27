import assert from "node:assert/strict";
import test from "node:test";
import { createRefreshJob } from "./refresh-jobs.ts";
import { createRefreshJobHandlers } from "./refresh-handlers.ts";

const workspace = "11111111-1111-4111-8111-111111111111";
const baseJob = (kind: "fact_projection" | "action_queue_refresh") => {
  const result = createRefreshJob({ id: `${kind}-job`, workspace_id: workspace, kind, dedupe_key: `${kind}:1`, now: new Date("2026-01-01T00:00:00.000Z") });
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error("fixture job could not be created");
  return result.job;
};

function fakeAdmin(eventRows: unknown[] = [], semanticRows: unknown[] = [], queryLog: string[] = [], missingIdentityVersion = false) {
  const writes: Array<{ table: string; rows: unknown[]; onConflict?: string }> = [];
  let missingIdentityVersionReads = 0;
  const admin = {
    from(table: string) {
      const rows = table === "trackmcp_events"
        ? eventRows
        : table === "trackmcp_servers"
          ? eventRows.map((row) => ({ id: row && typeof row === "object" ? (row as { server_id?: unknown }).server_id : null }))
          : semanticRows;
      let selectedColumns = "";
      const query = {
        select(columns: string) { selectedColumns = columns; queryLog.push(`select:${table}:${columns}`); return query; },
        eq() { return query; },
        gte(column: string, value: string) { queryLog.push(`gte:${table}:${column}:${value}`); return query; },
        lt(column: string, value: string) { queryLog.push(`lt:${table}:${column}:${value}`); return query; },
        order() { return query; },
        limit: async () => missingIdentityVersion && table === "trackmcp_events" && selectedColumns.includes("account_identity_version") && missingIdentityVersionReads++ === 0
          ? { data: null, error: { code: "PGRST204", message: "column trackmcp_events.account_identity_version does not exist" } }
          : ({ data: rows, error: null }),
        upsert: async (values: unknown[], options?: { onConflict?: string }) => { writes.push({ table, rows: values, onConflict: options?.onConflict }); return { error: null }; },
      };
      return query;
    },
  };
  return { admin, writes };
}

function legacyIdentityVersionAdmin(eventRows: unknown[], queryLog: string[] = []) {
  return fakeAdmin(eventRows, [], queryLog, true);
}

test("windowed ingest jobs restrict event projections to their source window", async () => {
  const queryLog: string[] = [];
  const { admin } = fakeAdmin([], [], queryLog);
  const result = createRefreshJob({
    id: "windowed-job",
    workspace_id: workspace,
    kind: "catalog_recompute",
    dedupe_key: "ingest-window:1965696:catalog_recompute",
    now: new Date("2026-01-01T00:00:00.000Z"),
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  await createRefreshJobHandlers(admin as never).catalog_recompute?.({ job: result.job, now: new Date() });
  assert.equal(queryLog.filter((entry) => entry.startsWith("gte:trackmcp_events:started_at:")).length, 1);
  assert.equal(queryLog.filter((entry) => entry.startsWith("lt:trackmcp_events:started_at:")).length, 1);
});

test("legacy fingerprinted ingest jobs still restrict projections to their source window", async () => {
  const queryLog: string[] = [];
  const { admin } = fakeAdmin([], [], queryLog);
  const result = createRefreshJob({
    id: "legacy-windowed-job",
    workspace_id: workspace,
    kind: "catalog_entity_recompute",
    dedupe_key: `ingest-window:1965696:${"a".repeat(64)}:catalog_entity_recompute`,
    now: new Date("2026-01-01T00:00:00.000Z"),
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  await createRefreshJobHandlers(admin as never).catalog_entity_recompute?.({ job: result.job, now: new Date() });
  assert.equal(queryLog.filter((entry) => entry.startsWith("gte:trackmcp_events:started_at:")).length, 1);
  assert.equal(queryLog.filter((entry) => entry.startsWith("lt:trackmcp_events:started_at:")).length, 1);
});

test("fact projection selects bounded metadata and persists semantic facts", async () => {
  const queryLog: string[] = [];
  const { admin, writes } = fakeAdmin([{ event_id: "evt-1", event_type: "tool_call", service: "demo", environment: "prod", started_at: "2026-01-01T00:00:00.000Z", success: true, is_error: false, tool_name: "search", transport: "stdio" }], [], queryLog);
  const handler = createRefreshJobHandlers(admin as never).fact_projection;
  assert.ok(handler);
  const result = await handler({ job: baseJob("fact_projection"), now: new Date(), signal: undefined });
  assert.deepEqual(result, { outcome: "succeeded" });
  const eventSelect = queryLog.find((entry) => entry.startsWith("select:trackmcp_events:")) || "";
  assert.match(eventSelect, /interaction_link_source/);
  assert.match(eventSelect, /retry_of_event_id/);
  assert.match(eventSelect, /request_state_hash/);
  assert.equal(writes.length, 1);
  assert.equal(writes[0]?.table, "trackmcp_semantic_facts");
  assert.equal((writes[0]?.rows[0] as { payload?: unknown }).payload, undefined);
});

test("fact projection falls back when the additive identity-version column is pending", async () => {
  const queryLog: string[] = [];
  const { admin, writes } = legacyIdentityVersionAdmin([{ event_id: "legacy-evt", event_type: "tool_call", service: "demo", environment: "prod", started_at: "2026-01-01T00:00:00.000Z", success: true, is_error: false }], queryLog);
  const handler = createRefreshJobHandlers(admin as never, { taskTransitionsEnabled: false }).fact_projection;
  assert.ok(handler);
  assert.deepEqual(await handler({ job: baseJob("fact_projection"), now: new Date() }), { outcome: "succeeded" });
  assert.equal(queryLog.filter((entry) => entry.startsWith("select:trackmcp_events:")).length, 2);
  assert.equal(writes.some((write) => write.table === "trackmcp_semantic_facts"), true);
});

test("fact projection persists server protocol request and response roles for durable analytics", async () => {
  const events = [
    {
      event_id: "protocol-request-1", event_type: "protocol", service: "demo", environment: "prod",
      started_at: "2026-01-01T00:00:00.000Z", mcp_method: "elicitation/create", success: true, is_error: false,
      payload: { name: "protocol_request_observed", _trackmcp: { observation_kind: "protocol_request", observation_source: "server" } },
    },
    {
      event_id: "protocol-response-1", event_type: "protocol", service: "demo", environment: "prod",
      started_at: "2026-01-01T00:00:01.000Z", mcp_method: "elicitation/create", result_type: "input_required", input_request_count: 1, input_response_count: 0, success: true, is_error: false,
      payload: { name: "protocol_response_observed", _trackmcp: { observation_kind: "protocol_response", observation_source: "server" }, private_result: "never-persist" },
    },
  ];
  const { admin, writes } = fakeAdmin(events);
  const handler = createRefreshJobHandlers(admin as never).fact_projection;
  assert.ok(handler);
  assert.deepEqual(await handler({ job: baseJob("fact_projection"), now: new Date() }), { outcome: "succeeded" });
  const rows = writes.find((write) => write.table === "trackmcp_semantic_facts")?.rows as Array<{ dimensions?: Record<string, unknown>; measures?: Record<string, unknown>; payload?: unknown }>;
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((row) => row.dimensions?.protocol_observation_kind), ["protocol_request", "protocol_response"]);
  assert.equal(rows[1]?.measures?.input_request_count, 1);
  assert.equal(rows[1]?.payload, undefined);
  assert.equal(JSON.stringify(rows).includes("never-persist"), false);
});

test("task transition projection is enabled by default and writes only explicit task evidence", async () => {
  const event = {
    event_id: "task-event-1", event_type: "protocol", service: "demo", environment: "prod", started_at: "2026-01-01T00:00:00.000Z",
    task_id: "secret-task-handle", mcp_method: "tasks/get", payload: { task_status: "completed" }, success: true, is_error: false, transport: "streamable_http",
  };
  const disabled = fakeAdmin([event]);
  const disabledHandler = createRefreshJobHandlers(disabled.admin as never, { taskTransitionsEnabled: false }).fact_projection;
  assert.ok(disabledHandler);
  assert.deepEqual(await disabledHandler({ job: baseJob("fact_projection"), now: new Date() }), { outcome: "succeeded" });
  assert.equal(disabled.writes.some((write) => write.table === "trackmcp_task_transitions"), false);

  const enabled = fakeAdmin([event]);
  const enabledHandler = createRefreshJobHandlers(enabled.admin as never, { taskTransitionsEnabled: true }).fact_projection;
  assert.ok(enabledHandler);
  assert.deepEqual(await enabledHandler({ job: baseJob("fact_projection"), now: new Date() }), { outcome: "succeeded" });
  const transition = enabled.writes.find((write) => write.table === "trackmcp_task_transitions");
  assert.ok(transition);
  assert.equal((transition.rows[0] as { state?: string }).state, "completed");
  assert.equal(JSON.stringify(transition.rows).includes("secret-task-handle"), false);

  const defaultEnabled = fakeAdmin([event]);
  const defaultHandler = createRefreshJobHandlers(defaultEnabled.admin as never).fact_projection;
  assert.ok(defaultHandler);
  await defaultHandler({ job: baseJob("fact_projection"), now: new Date() });
  assert.equal(defaultEnabled.writes.some((write) => write.table === "trackmcp_task_transitions"), true);
});

test("fact projection selects task identity and payload required for transition history", async () => {
  const event = {
    event_id: "task-event-columns", event_type: "protocol", service: "demo", environment: "prod", started_at: "2026-01-01T00:00:00.000Z",
    task_id: "task-columns", payload: { task_status: "working" }, success: true, is_error: false, transport: "streamable_http",
  };
  const queryLog: string[] = [];
  const { admin, writes } = fakeAdmin([event], [], queryLog);
  const handler = createRefreshJobHandlers(admin as never).fact_projection;
  assert.ok(handler);
  await handler({ job: baseJob("fact_projection"), now: new Date() });
  const select = queryLog.find((entry) => entry.startsWith("select:trackmcp_events:"));
  assert.ok(select);
  assert.match(select, /task_id/);
  assert.match(select, /payload/);
  const transition = writes.find((write) => write.table === "trackmcp_task_transitions");
  assert.ok(transition);
  assert.equal((transition.rows[0] as { state?: string }).state, "working");
});

test("action queue refresh defers cleanly on cancellation", async () => {
  const { admin } = fakeAdmin();
  const handler = createRefreshJobHandlers(admin as never).action_queue_refresh;
  assert.ok(handler);
  const controller = new AbortController();
  controller.abort();
  assert.deepEqual(await handler({ job: baseJob("action_queue_refresh"), now: new Date(), signal: controller.signal }), {
    outcome: "deferred", detail: "worker deadline deferred this job",
  });
});

test("catalog refresh is a bounded no-op without observations and retention remains fail-closed", async () => {
  const { admin } = fakeAdmin();
  const handlers = createRefreshJobHandlers(admin as never);
  assert.deepEqual(await handlers.catalog_recompute?.({ job: baseJob("fact_projection"), now: new Date() }), { outcome: "succeeded" });
  assert.deepEqual(await handlers.retention_cleanup?.({ job: baseJob("fact_projection"), now: new Date() }), { outcome: "failed", error_code: "approval_required", detail: "retention cleanup requires an approved dry-run batch" });
});

test("catalog refresh writes only hash-based version rows", async () => {
  const { admin, writes } = fakeAdmin([{ server_id: "11111111-1111-4111-8111-111111111111", catalog_kind: "tools", catalog_item_count: 1, catalog_item_name_hashes: ["a".repeat(64)], started_at: "2026-01-01T00:00:00Z" }]);
  const handler = createRefreshJobHandlers(admin as never).catalog_recompute;
  assert.ok(handler);
  assert.deepEqual(await handler({ job: baseJob("fact_projection"), now: new Date() }), { outcome: "succeeded" });
  const catalogWrite = writes.find((write) => write.table === "trackmcp_catalog_versions");
  assert.ok(catalogWrite);
  assert.equal((catalogWrite.rows[0] as { catalog?: unknown }).catalog, undefined);
  assert.equal((catalogWrite.rows[0] as { workspace_id?: unknown }).workspace_id, workspace);
  assert.equal((catalogWrite.rows[0] as { snapshot_hash?: unknown }).snapshot_hash?.toString().length, 64);
  assert.equal(catalogWrite.onConflict, "workspace_id,server_id,environment_id,transport,catalog_kind,snapshot_hash");
  assert.equal((catalogWrite.rows[0] as { transport?: string }).transport, "unknown");
});

test("catalog refresh preserves structured database error context", async () => {
  const admin = {
    from() {
      const query = {
        select() { return query; },
        eq() { return query; },
        order() { return query; },
        limit: async () => ({ data: null, error: { code: "42P10", message: "no unique or exclusion constraint matching the ON CONFLICT specification", details: "constraint mismatch", hint: "create a matching unique index" } }),
      };
      return query;
    },
  };
  const handler = createRefreshJobHandlers(admin as never).catalog_recompute;
  assert.ok(handler);
  const result = await handler({ job: baseJob("fact_projection"), now: new Date() });
  assert.deepEqual(result, {
    outcome: "retryable",
    error_code: "conflict_target_missing",
    detail: "code=42P10; message=no unique or exclusion constraint matching the ON CONFLICT specification; details=constraint mismatch; hint=create a matching unique index",
  });
});

test("catalog entity refresh writes idempotent hash-only read rows", async () => {
  const { admin, writes } = fakeAdmin([{
    event_id: "resource-read-1",
    server_id: "server-1",
    environment: "production",
    mcp_method: "resources/read",
    catalog_kind: "resources",
    catalog_item_uri_hashes: ["a".repeat(64)],
    started_at: "2026-01-01T00:00:00Z",
    success: true,
    is_error: false,
  }]);
  const handler = createRefreshJobHandlers(admin as never).catalog_entity_recompute;
  assert.ok(handler);
  assert.deepEqual(await handler({ job: baseJob("fact_projection"), now: new Date() }), { outcome: "succeeded" });
  const entityWrite = writes.find((write) => write.table === "trackmcp_catalog_entity_reads");
  assert.ok(entityWrite);
  assert.equal((entityWrite.rows[0] as { entity_hash?: string }).entity_hash, "a".repeat(64));
  assert.equal((entityWrite.rows[0] as { payload?: unknown }).payload, undefined);
});

test("catalog entity refresh writes bounded prompt reads with explicit result state", async () => {
  const { admin, writes } = fakeAdmin([{
    event_id: "prompt-read-1",
    server_id: "server-1",
    environment: "production",
    mcp_method: "prompts/get",
    catalog_kind: "prompts",
    catalog_item_name_hashes: ["b".repeat(64)],
    started_at: "2026-01-01T00:00:01Z",
    success: false,
    is_error: false,
    result_type: "input_required",
    prompt_name: "secret-prompt-name",
  }]);
  const handler = createRefreshJobHandlers(admin as never).catalog_entity_recompute;
  assert.ok(handler);
  assert.deepEqual(await handler({ job: baseJob("fact_projection"), now: new Date() }), { outcome: "succeeded" });
  const entityWrite = writes.find((write) => write.table === "trackmcp_catalog_entity_reads");
  assert.ok(entityWrite);
  assert.equal((entityWrite.rows[0] as { catalog_kind?: string }).catalog_kind, "prompts");
  assert.equal((entityWrite.rows[0] as { entity_hash?: string }).entity_hash, "b".repeat(64));
  assert.equal((entityWrite.rows[0] as { result_type?: string }).result_type, "input_required");
  assert.equal(JSON.stringify(entityWrite.rows).includes("secret-prompt-name"), false);
});

function catalogEnvironmentAdmin(events: unknown[], realEnvironmentId: string | null) {
  const writes: Array<{ table: string; rows: Array<Record<string, unknown>> }> = [];
  let serverIds: string[] = [];
  const admin = {
    from(table: string) {
      const query: Record<string, unknown> = {
        select() { return query; },
        eq() { return query; },
        gte() { return query; },
        lt() { return query; },
        order() { return query; },
        in() { return query; },
        limit: async () => {
          if (table === "trackmcp_events") return { data: events, error: null };
          if (table === "trackmcp_servers") return { data: serverIds.map((id) => ({ id })), error: null };
          if (table === "trackmcp_environments") {
            return { data: realEnvironmentId ? serverIds.map((id) => ({ id: realEnvironmentId, server_id: id, name: "production" })) : [], error: null };
          }
          return { data: [], error: null };
        },
        upsert: async (rows: Array<Record<string, unknown>>) => {
          writes.push({ table, rows });
          if (table === "trackmcp_servers") serverIds = rows.map((row) => String(row.id));
          return { error: null };
        },
      };
      return query;
    },
  };
  return { admin, writes };
}

const catalogEvent = {
  server_id: null,
  service: "clean-run-mcp",
  environment: "production",
  environment_id: null,
  session_id: "session-1",
  transport: "streamable_http",
  protocol_version: "2025-11-25",
  catalog_kind: "tools",
  catalog_item_count: 2,
  catalog_item_name_hashes: ["a".repeat(64), "b".repeat(64)],
  catalog_item_uri_hashes: [],
  started_at: "2026-01-02T00:00:00Z",
};

test("a derived environment id is replaced by the id the environment row actually has", async () => {
  const realEnvironmentId = "44444444-4444-4444-8444-444444444444";
  const { admin, writes } = catalogEnvironmentAdmin([catalogEvent], realEnvironmentId);
  const created = createRefreshJob({ id: "catalog-env", workspace_id: workspace, kind: "catalog_recompute", dedupe_key: "catalog-env:1", now: new Date("2026-01-01T00:00:00.000Z") });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const result = await createRefreshJobHandlers(admin as never).catalog_recompute?.({ job: created.job, now: new Date() });
  assert.equal(result?.outcome, "succeeded");
  const versionWrite = writes.find((entry) => entry.table === "trackmcp_catalog_versions");
  assert.ok(versionWrite, "expected a catalog version write");
  assert.equal(versionWrite?.rows.length, 1);
  assert.equal(versionWrite?.rows[0].environment_id, realEnvironmentId);
});

test("no environment row means a null environment id rather than a foreign key that cannot resolve", async () => {
  const { admin, writes } = catalogEnvironmentAdmin([catalogEvent], null);
  const created = createRefreshJob({ id: "catalog-no-env", workspace_id: workspace, kind: "catalog_recompute", dedupe_key: "catalog-no-env:1", now: new Date("2026-01-01T00:00:00.000Z") });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const result = await createRefreshJobHandlers(admin as never).catalog_recompute?.({ job: created.job, now: new Date() });
  assert.equal(result?.outcome, "succeeded");
  const versionWrite = writes.find((entry) => entry.table === "trackmcp_catalog_versions");
  assert.ok(versionWrite, "expected a catalog version write");
  assert.equal(versionWrite?.rows[0].environment_id, null);
});

test("a read observation does not replace the listing it followed", async () => {
  const realEnvironmentId = "55555555-5555-4555-8555-555555555555";
  const listing = {
    ...catalogEvent,
    event_type: "catalog",
    catalog_kind: "prompts",
    catalog_item_count: 1,
    catalog_item_name_hashes: ["c".repeat(64)],
    catalog_item_uri_hashes: [],
    started_at: "2026-01-02T00:00:00Z",
  };
  const read = {
    ...catalogEvent,
    event_type: "protocol",
    catalog_kind: "prompts",
    catalog_item_count: null,
    catalog_item_name_hashes: [],
    catalog_item_uri_hashes: [],
    started_at: "2026-01-02T00:00:05Z",
  };
  const { admin, writes } = catalogEnvironmentAdmin([read, listing], realEnvironmentId);
  const created = createRefreshJob({ id: "catalog-read", workspace_id: workspace, kind: "catalog_recompute", dedupe_key: "catalog-read:1", now: new Date("2026-01-01T00:00:00.000Z") });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const result = await createRefreshJobHandlers(admin as never).catalog_recompute?.({ job: created.job, now: new Date() });
  assert.equal(result?.outcome, "succeeded");
  const versionWrite = writes.find((entry) => entry.table === "trackmcp_catalog_versions");
  assert.ok(versionWrite, "expected a catalog version write");
  const promptsRow = versionWrite?.rows.find((row) => row.catalog_kind === "prompts");
  assert.ok(promptsRow, "expected a prompts snapshot row");
  assert.equal(promptsRow?.item_count, 1);
  assert.equal((promptsRow?.item_name_hashes as string[]).length, 1);
});
