import { createHash } from "node:crypto";
import type { CanonicalTrackMCPEvent } from "./types.ts";
import { projectTrackMCPFact, type TrackMCPFact } from "./facts.ts";
import { persistTrackMCPFacts } from "./fact-writer.ts";
import { evaluateTrackMCPActionQueue, persistTrackMCPActionQueue } from "./action-queue.ts";
import { buildCatalogVersionWrites, planCatalogVersionPersistence, type CatalogObservationRow, type ExistingCatalogVersion } from "./catalog-refresh.ts";
import { buildCatalogEntityReadWrites, type CatalogEntityReadObservation } from "./catalog-entities.ts";
import { buildTaskTransitionWrites, persistTrackMCPTaskTransitions } from "./task-transitions.ts";
import type { RefreshJobHandlerRegistry } from "./refresh-worker.ts";

const MAX_ROWS = 500;
// Keep task_id and payload in the bounded projection: task transition
// projection intentionally hashes the identifier and derives status only from
// this query result. Omitting either field silently turns valid task events
// into ordinary semantic facts with no transition history.
const EVENT_COLUMNS = "event_id,event_type,service,environment,started_at,client_name,client_version,transport,account_key,account_identity_source,account_identity_version,tool_name,duration_ms,payload_size_bytes,retry_number,result_type,interaction_id,interaction_link_source,retry_of_event_id,request_state_hash,input_request_count,input_response_count,resource_audience,resource_priority,is_error,success,error_class,error_code,task_id,payload";
const LEGACY_EVENT_COLUMNS = EVENT_COLUMNS.replace(",account_identity_version", "");

type QueryResult<T> = { data: T[] | null; error: { code?: string; message: string } | null };
type Query = {
  select(columns: string): Query;
  eq(column: string, value: string): Query;
  gte?(column: string, value: string): Query;
  lt?(column: string, value: string): Query;
  order(column: string, options: { ascending: boolean }): Query;
  limit(value: number): PromiseLike<QueryResult<unknown>>;
  update(values: Record<string, unknown>): Query;
};
type RefreshAdmin = { from(table: string): Query & { upsert(rows: unknown[], options: { onConflict: string; ignoreDuplicates: boolean }): PromiseLike<{ error: { code?: string; message: string } | null }> } };
type RefreshHandlerOptions = { taskTransitionsEnabled?: boolean };

const REFRESH_WINDOW_MS = 15 * 60 * 1000;

/**
 * Ingest-created jobs carry their 15-minute source window in the dedupe key.
 * Restricting projection reads to that window avoids rescanning the newest 500
 * events for every job. Legacy/manual jobs keep the bounded latest-500 query.
 */
function jobWindow(job: { dedupe_key: string }): { start: string; end: string } | null {
  // Older accepted ingests included a batch fingerprint between the UTC
  // window and job kind. Preserve that source window when replaying those
  // rows; falling back to the latest bounded rows can silently omit an event
  // once a busy workspace has more than MAX_ROWS observations.
  const match = /^ingest-window:(\d+)(?::[a-f0-9]{64})?:[a-z_]+$/i.exec(job.dedupe_key);
  if (!match) return null;
  const window = Number(match[1]);
  if (!Number.isSafeInteger(window) || window < 0) return null;
  const start = new Date(window * REFRESH_WINDOW_MS);
  const end = new Date((window + 1) * REFRESH_WINDOW_MS);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return null;
  return { start: start.toISOString(), end: end.toISOString() };
}

function applyJobWindow(query: Query, job: { dedupe_key: string }, column: string): Query {
  const range = jobWindow(job);
  const gte = query.gte;
  const lt = query.lt;
  if (!range || typeof gte !== "function" || typeof lt !== "function") return query;
  return lt.call(gte.call(query, column, range.start), column, range.end);
}

function isMissingAccountIdentityVersionColumn(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as Record<string, unknown>;
  const text = `${typeof record.code === "string" ? record.code : ""} ${typeof record.message === "string" ? record.message : ""}`.toLowerCase();
  return text.includes("account_identity_version") && (text.includes("column") || text.includes("pgrst204") || text.includes("42703"));
}

async function readProjectionEvents(admin: RefreshAdmin, job: { workspace_id: string; dedupe_key: string }) {
  const read = async (columns: string) => {
    const query = applyJobWindow(admin.from("trackmcp_events").select(columns).eq("workspace_id", job.workspace_id), job, "started_at");
    return query.order("started_at", { ascending: false }).limit(MAX_ROWS);
  };
  const result = await read(EVENT_COLUMNS);
  // The account identity version migration is additive and may lag a rolling
  // deployment. It is optional in the canonical event contract, so preserve
  // projection freshness by using the legacy select while that migration is
  // pending, matching the ingest and analytics compatibility path.
  return result.error && isMissingAccountIdentityVersionColumn(result.error)
    ? read(LEGACY_EVENT_COLUMNS)
    : result;
}

/* The job row keeps only a coarse label and the batch summary keeps only that
   label too, so a handler that fails had no diagnosable trace anywhere. This
   writes the actual provider error once per failure, sanitized the same way the
   worker boundary sanitizes it: no URLs, no credentials, one line. */
function sanitizeDiagnostic(value: string): string {
  return value
    .replace(/[\r\n]+/g, " ")
    .replace(/(?:bearer\s+|api[_-]?key\s*[:=]\s*|secret\s*[:=]\s*|token\s*[:=]\s*)\S+/gi, "[redacted]")
    .replace(/tmcp_[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/https?:\/\/\S+/gi, "[url]")
    .slice(0, 300);
}

function retryable(error: unknown, step = "unknown", aborted = false) {
  const message = error instanceof Error
    ? error.message
    : typeof error === "string"
      ? error
      : error && typeof error === "object"
        ? ["code", "message", "details", "hint"]
          .map((field) => {
            const value = (error as Record<string, unknown>)[field];
            return value === undefined || value === null || value === "" ? null : `${field}=${String(value)}`;
          })
          .filter((value): value is string => Boolean(value))
          .join("; ") || "refresh handler failed"
        : "refresh handler failed";
  const structured = error && typeof error === "object" ? error as Record<string, unknown> : {};
  const databaseCode = typeof structured.code === "string" ? structured.code.toUpperCase() : "";
  console.warn(
    "TrackMCP refresh handler error",
    JSON.stringify({
      step,
      aborted,
      name: error instanceof Error ? error.name : null,
      code: databaseCode || null,
      message: sanitizeDiagnostic(message),
      details: sanitizeDiagnostic(typeof structured.details === "string" ? structured.details : ""),
      hint: sanitizeDiagnostic(typeof structured.hint === "string" ? structured.hint : ""),
    }),
  );
  const lowerMessage = message.toLowerCase();
  // Keep worker diagnostics useful without persisting provider SQL, table
  // names, URLs, or credentials. These categories are intentionally coarse
  // and bounded; the full error remains redacted by the worker boundary.
  const errorCode = databaseCode === "PGRST205" || databaseCode === "42P01" || /relation .* does not exist|could not find the table/i.test(lowerMessage)
    ? "schema_missing"
    : databaseCode === "23514" || /violates .*check constraint/i.test(lowerMessage)
      ? "constraint_violation"
      : databaseCode === "42P10" || /no unique or exclusion constraint matching/i.test(lowerMessage)
        ? "conflict_target_missing"
        : databaseCode === "23505" || /duplicate key value violates unique constraint/i.test(lowerMessage)
          ? "unique_conflict"
          : /timeout|timed out/i.test(lowerMessage)
            ? "handler_timeout"
            : "handler_failure";
  return { outcome: "retryable" as const, error_code: errorCode, detail: message.slice(0, 200) };
}

function uuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function ensureCatalogServerRegistryRows(admin: RefreshAdmin, workspaceId: string, serverIds: readonly unknown[]) {
  const existing = await admin.from("trackmcp_servers").select("id").eq("workspace_id", workspaceId).limit(MAX_ROWS);
  if (existing.error) return { error: existing.error, owned: new Set<string>() };
  const owned = new Set((existing.data || []).map((row) => (row && typeof row === "object" ? (row as { id?: unknown }).id : null)).filter(uuid));
  const candidates = [...new Set(serverIds.filter(uuid))].filter((serverId) => !owned.has(serverId));
  if (candidates.length) {
    const inserted = await admin.from("trackmcp_servers").upsert(candidates.map((serverId) => ({
      id: serverId,
      workspace_id: workspaceId,
      name: `MCP server ${serverId.slice(0, 8)}`,
      slug: `server-${serverId}`,
    })), { onConflict: "id", ignoreDuplicates: true });
    if (inserted.error) return { error: inserted.error, owned };
    const refreshed = await admin.from("trackmcp_servers").select("id").eq("workspace_id", workspaceId).limit(MAX_ROWS);
    if (refreshed.error) return { error: refreshed.error, owned };
    for (const row of refreshed.data || []) {
      const id = row && typeof row === "object" ? (row as { id?: unknown }).id : null;
      if (uuid(id)) owned.add(id);
    }
  }
  return { error: null, owned };
}

/**
 * A stable, UUID-shaped identifier derived from a seed. The SDK reports the
 * service and environment it runs in but no server id, and the catalog tables
 * require one, so the worker derives an identifier from the same pair the
 * analytics scope key already uses. The same seed always produces the same id,
 * which keeps snapshot rows idempotent across runs.
 */
function stableUuid(seed: string): string {
  const hex = createHash("sha256").update(seed, "utf8").digest("hex");
  const variant = ((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, "0");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Create the environment rows and hand back the ids the database actually
 * assigned. The environments table generates its own uuid, so the id this
 * handler derives from `serverId:environment:<name>` is a label and not a row.
 * Writing it onto a catalog version violates
 * trackmcp_catalog_versions_environment_id_fkey (23503) for every workspace
 * whose observations carry a derived id, which is every SDK workspace that
 * reports a service and an environment but no ids.
 */
async function ensureCatalogEnvironmentRows(admin: RefreshAdmin, environments: ReadonlyArray<{ serverId: string; name: string }>) {
  const unique = [...new Map(environments.map((entry) => [`${entry.serverId}:${entry.name}`, entry])).values()];
  const ids = new Map<string, string>();
  if (!unique.length) return { error: null, ids };
  const inserted = await admin.from("trackmcp_environments").upsert(unique.map((entry) => ({
    server_id: entry.serverId,
    name: entry.name,
  })), { onConflict: "server_id,name", ignoreDuplicates: true });
  if (inserted.error) return { error: inserted.error, ids };
  const wanted = new Set(unique.map((entry) => entry.serverId));
  const base = admin.from("trackmcp_environments").select("id,server_id,name");
  // Older adapters expose no `in` filter; fall back to the bounded read and
  // filter by the servers we just wrote for.
  const scoped = typeof (base as { in?: unknown }).in === "function"
    ? (base as unknown as { in(column: string, values: string[]): Query }).in("server_id", [...wanted])
    : base;
  const rows = await scoped.limit(MAX_ROWS);
  if (rows.error) return { error: rows.error, ids };
  for (const row of rows.data || []) {
    if (!row || typeof row !== "object") continue;
    const record = row as { id?: unknown; server_id?: unknown; name?: unknown };
    if (!uuid(record.id) || typeof record.server_id !== "string" || typeof record.name !== "string") continue;
    if (!wanted.has(record.server_id)) continue;
    ids.set(`${record.server_id}:${record.name}`, record.id);
  }
  return { error: null, ids };
}

function factsFromRows(rows: unknown[]): TrackMCPFact[] {
  return rows.filter((row): row is CanonicalTrackMCPEvent => Boolean(row && typeof row === "object" && typeof (row as { event_id?: unknown }).event_id === "string"))
    .map((row) => projectTrackMCPFact(row));
}

export function createRefreshJobHandlers(admin: RefreshAdmin, options: RefreshHandlerOptions = {}): RefreshJobHandlerRegistry {
  // The transition-history migration is additive and service-role-only. Keep
  // it enabled by default so explicit task evidence is not silently discarded;
  // operators retain an explicit opt-out for rollback or migration windows.
  const taskTransitionsEnabled = options.taskTransitionsEnabled ?? process.env.TRACKMCP_TASK_TRANSITIONS_ENABLED !== "false";
  return {
    async fact_projection({ job, signal }) {
      if (signal?.aborted) return { outcome: "deferred", detail: "worker deadline deferred this job" };
      try {
        const result = await readProjectionEvents(admin, job);
        if (result.error) return retryable(result.error);
        const facts = factsFromRows(result.data || []);
        const persisted = await persistTrackMCPFacts(admin as never, job.workspace_id, facts);
        if (persisted.error) return retryable(persisted.error);
        if (taskTransitionsEnabled) {
          const transitions = await persistTrackMCPTaskTransitions(admin as never, buildTaskTransitionWrites(job.workspace_id, facts));
          if (transitions.error) return retryable(transitions.error);
        }
        return { outcome: "succeeded" as const };
      } catch (error) {
        return retryable(error);
      }
    },
    async action_queue_refresh({ job, signal }) {
      if (signal?.aborted) return { outcome: "deferred", detail: "worker deadline deferred this job" };
      try {
        const result = await admin.from("trackmcp_semantic_facts").select("source_event_id,fact_version,fact_type,event_type,service,environment,observed_at,semantic,dimensions,measures,error").eq("workspace_id", job.workspace_id).order("observed_at", { ascending: false }).limit(MAX_ROWS);
        if (result.error) return retryable(result.error);
        const facts = (result.data || []) as TrackMCPFact[];
        const persisted = await persistTrackMCPActionQueue(admin as never, evaluateTrackMCPActionQueue(job.workspace_id, facts));
        return persisted.error ? retryable(persisted.error) : { outcome: "succeeded" as const };
      } catch (error) {
        return retryable(error);
      }
    },
    async catalog_recompute({ job, signal }) {
      if (signal?.aborted) return { outcome: "deferred", detail: "worker deadline deferred this job" };
      try {
        const query = applyJobWindow(admin.from("trackmcp_events").select("server_id,environment_id,service,environment,session_id,transport,protocol_version,event_type,catalog_kind,catalog_item_count,catalog_item_name_hashes,catalog_item_uri_hashes,started_at").eq("workspace_id", job.workspace_id), job, "started_at");
        const result = await query.order("started_at", { ascending: false }).limit(MAX_ROWS);
        if (result.error) return retryable(result.error, "observations_query", signal?.aborted ?? false);
        const observations = (result.data || []) as CatalogObservationRow[];
        // The SDK sends the service and environment it runs in but no server
        // id. Without one every observation was dropped and the job still
        // reported success, so the catalog stayed empty for every SDK
        // workspace. Derive a stable id from that pair and register it, then
        // keep observations that resolve to a server this workspace owns.
        const derived = observations.map((observation) => {
          const rawServer = typeof observation.server_id === "string" ? observation.server_id : "";
          const service = typeof observation.service === "string" ? observation.service.trim().slice(0, 128) : "";
          const environment = typeof observation.environment === "string" ? observation.environment.trim().slice(0, 64) : "";
          if (rawServer && uuid(rawServer)) return { observation, serverId: rawServer, environmentName: environment };
          if (!service) return { observation, serverId: "", environmentName: "" };
          const serverId = stableUuid(`${job.workspace_id}:server:${service}`);
          const environmentId = environment ? stableUuid(`${serverId}:environment:${environment}`) : "";
          return {
            observation: {
              ...observation,
              server_id: serverId,
              environment_id: typeof observation.environment_id === "string" && uuid(observation.environment_id) ? observation.environment_id : (environmentId || null),
            },
            serverId,
            environmentName: environment,
          };
        });
        const registry = await ensureCatalogServerRegistryRows(admin, job.workspace_id, derived.map((entry) => entry.serverId));
        if (registry.error) return retryable(registry.error, "server_registry", signal?.aborted ?? false);
        const registered = await ensureCatalogEnvironmentRows(admin, derived.filter((entry) => entry.serverId && entry.environmentName).map((entry) => ({ serverId: entry.serverId, name: entry.environmentName })));
        if (registered.error) return retryable(registered.error, "environment_registry", signal?.aborted ?? false);
        /* Point the snapshot at the environment row that exists, not at the
           label derived from its name. With no environment name there is no row
           to reference, and the column is nullable on purpose. */
        /* A read is not a catalogue listing. validation.ts stamps a catalog kind
           onto resources/read and prompts/get so entity projections keep their
           reads, but those events carry no item count, and the newest
           observation per kind wins - so a read that followed a listing replaced
           it and the snapshot said zero items. Build snapshots from list
           observations only and leave reads to catalog_entity_recompute. */
        const isListing = (observation: CatalogObservationRow) => observation.event_type === "catalog" || typeof observation.catalog_item_count === "number";
        const ownedObservations = derived.filter((entry) => registry.owned.has(entry.serverId) && isListing(entry.observation)).map((entry) => ({
          ...entry.observation,
          environment_id: (entry.environmentName ? registered.ids.get(`${entry.serverId}:${entry.environmentName}`) : undefined) ?? null,
        }));
        const existing = await admin.from("trackmcp_catalog_versions").select("id,server_id,environment_id,transport,catalog_kind,item_count,item_name_hashes,item_uri_hashes,snapshot_hash,complete,truncated,discovered_at").eq("workspace_id", job.workspace_id).order("discovered_at", { ascending: false }).limit(MAX_ROWS);
        if (existing.error) return retryable(existing.error, "existing_versions", signal?.aborted ?? false);
        const writes = buildCatalogVersionWrites(job.workspace_id, ownedObservations, (existing.data || []) as ExistingCatalogVersion[]);
        if (!writes.length) return { outcome: "succeeded" as const };
        /* Which observation became which row, in one bounded line. A snapshot
           row keeps no reference to the event it came from, so a row that says
           zero items cannot be traced back to the event that produced it. */
        console.warn(
          "TrackMCP catalog snapshot rows",
          JSON.stringify({
            workspace_id: job.workspace_id,
            rows: writes.slice(0, 20).map((write) => ({
              kind: write.catalog_kind,
              transport: write.transport,
              item_count: write.item_count,
              name_hashes: write.item_name_hashes.length,
              uri_hashes: write.item_uri_hashes.length,
              discovered_at: write.discovered_at,
            })),
            observations: ownedObservations.slice(0, 20).map((observation) => ({
              kind: observation.catalog_kind ?? null,
              raw_count: observation.catalog_item_count ?? null,
              name_hashes: Array.isArray(observation.catalog_item_name_hashes) ? observation.catalog_item_name_hashes.length : 0,
              uri_hashes: Array.isArray(observation.catalog_item_uri_hashes) ? observation.catalog_item_uri_hashes.length : 0,
              started_at: observation.started_at ?? null,
            })),
          }),
        );
        /* A content-keyed upsert can only ever ignore an identical snapshot,
           so a listing observed again after a bad row was recorded could not
           become newest again and the number stayed wrong. Rows that collide
           with an older snapshot of the same content get this observation's
           recency; rows that already are newest are left untouched. */
        const plan = planCatalogVersionPersistence(writes, (existing.data || []) as ExistingCatalogVersion[]);
        console.warn("TrackMCP catalog persistence", JSON.stringify({ workspace_id: job.workspace_id, inserts: plan.inserts.length, bumps: plan.bumps.length, skipped: plan.skipped }));
        if (plan.inserts.length) {
          const persisted = await admin.from("trackmcp_catalog_versions").upsert(plan.inserts, { onConflict: "workspace_id,server_id,environment_id,transport,catalog_kind,snapshot_hash", ignoreDuplicates: true });
          if (persisted.error) return retryable(persisted.error, "catalog_upsert", signal?.aborted ?? false);
        }
        /* Known consequence, on purpose: a bumped row moves later in time, so a
           row that was superseded by it can carry a previous_snapshot_id that
           points at a row newer than itself. Anything that renders history from
           this table must order by discovered_at and must not follow
           previous_snapshot_id expecting a monotonic chain. Rewriting the chain
           to stay ordered is a separate change; this one only restores which
           row is current. */
        for (const bump of plan.bumps) {
          const bumped = await admin.from("trackmcp_catalog_versions").update({ discovered_at: bump.discovered_at }).eq("workspace_id", job.workspace_id).eq("id", bump.id) as unknown as QueryResult<unknown>;
          if (bumped.error) return retryable(bumped.error, "catalog_recency", signal?.aborted ?? false);
        }
        return { outcome: "succeeded" as const };
      } catch (error) {
        return retryable(error, "unexpected", signal?.aborted ?? false);
      }
    },
    async catalog_entity_recompute({ job, signal }) {
      if (signal?.aborted) return { outcome: "deferred", detail: "worker deadline deferred this job" };
      try {
        const query = applyJobWindow(admin.from("trackmcp_events").select("event_id,server_id,environment,transport,catalog_kind,catalog_item_name_hashes,catalog_item_uri_hashes,mcp_method,started_at,success,is_error,result_type").eq("workspace_id", job.workspace_id), job, "started_at");
        const result = await query.order("started_at", { ascending: false }).limit(MAX_ROWS);
        if (result.error) return retryable(result.error);
        const writes = buildCatalogEntityReadWrites(job.workspace_id, (result.data || []) as CatalogEntityReadObservation[]);
        if (!writes.length) return { outcome: "succeeded" as const };
        const persisted = await admin.from("trackmcp_catalog_entity_reads").upsert(writes, { onConflict: "workspace_id,source_event_id,catalog_kind,entity_hash", ignoreDuplicates: true });
        return persisted.error ? retryable(persisted.error) : { outcome: "succeeded" as const };
      } catch (error) {
        return retryable(error);
      }
    },
    async retention_cleanup() {
      return { outcome: "failed" as const, error_code: "approval_required", detail: "retention cleanup requires an approved dry-run batch" };
    },
  };
}
