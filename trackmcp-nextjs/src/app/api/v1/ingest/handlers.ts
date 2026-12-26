import { NextResponse } from "next/server.js";
import { getSupabaseAdmin } from "../../../../lib/repository/supabase.ts";
import { hashTrackMCPKey } from "../../../../lib/telemetry/keys.ts";
import { recordFirstAcceptedIngest } from "../../../../lib/activation/milestones.ts";
import type { CanonicalTrackMCPEvent } from "../../../../lib/telemetry/types.ts";
import { deduplicateEvents, MAX_BATCH_EVENTS, MAX_REQUEST_BYTES, normalizeTrackMCPEvent, sanitizeIngestPayload, sanitizeIntentText } from "../../../../lib/telemetry/validation.ts";
import { projectTrackMCPFact } from "../../../../lib/telemetry/facts.ts";
import { persistTrackMCPFacts } from "../../../../lib/telemetry/fact-writer.ts";
import { evaluateTrackMCPActionQueue, persistTrackMCPActionQueue } from "../../../../lib/telemetry/action-queue.ts";
import { enqueueTrackMCPRefreshJobs, refreshBatchFingerprint } from "../../../../lib/telemetry/refresh-enqueue.ts";

function responseBody(error?: string, rejected = 0, extra: { errors?: string[]; missing_fields?: string[] } = {}) {
  return {
    accepted: 0,
    ignored_duplicates: 0,
    rejected,
    ...(error ? { error } : {}),
    ...(extra.errors && extra.errors.length > 1 ? { errors: extra.errors } : {}),
    ...(extra.missing_fields && extra.missing_fields.length ? { missing_fields: extra.missing_fields } : {}),
  };
}

function uuidOrNull(value: string | null | undefined): string | null {
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) ? value : null;
}

function scopeMatches(value: string, scope: unknown): boolean {
  return typeof scope !== "string" || scope.length === 0 || scope === value;
}

function isMissingAccountIdentityVersionColumn(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as Record<string, unknown>;
  const text = `${typeof record.code === "string" ? record.code : ""} ${typeof record.message === "string" ? record.message : ""}`.toLowerCase();
  return text.includes("account_identity_version") && (text.includes("column") || text.includes("pgrst204") || text.includes("42703"));
}

/**
 * Catalog projections reference the server registry. Telemetry clients are
 * allowed to send a stable server UUID before a dashboard user has manually
 * created a registry entry, so materialize the minimal tenant-scoped record
 * here. This is idempotent, contains no payload data, and deliberately does
 * not create environments from untrusted labels.
 */
async function ensureServerRegistryRows(supabase: NonNullable<ReturnType<typeof getSupabaseAdmin>>, workspaceId: string, serverIds: readonly (string | null | undefined)[]) {
  const rows = [...new Set(serverIds.map(uuidOrNull).filter((value): value is string => Boolean(value)))].map((serverId) => ({
    id: serverId,
    workspace_id: workspaceId,
    name: `MCP server ${serverId.slice(0, 8)}`,
    slug: `server-${serverId}`,
  }));
  if (!rows.length) return;
  const { error } = await supabase.from("trackmcp_servers").upsert(rows, { onConflict: "id", ignoreDuplicates: false });
  if (error) console.error("TrackMCP server registry upsert failed", { code: error.code, message: error.message });
}

function invalidBatchResponse(reason: string, rejected: number, status = 400, extra: { errors?: string[]; missing_fields?: string[] } = {}) {
  return NextResponse.json(responseBody(reason, rejected, extra), { status });
}

export function createIngestHandler(getAdmin: typeof getSupabaseAdmin = getSupabaseAdmin, options: { refreshJobsEnabled?: boolean } = {}) {
  // Refresh enqueue is part of the supported ingest path now that the queue
  // migration and fail-open worker boundary are shipped. Keep an explicit
  // opt-out for rollback/maintenance, but do not silently disable derived
  // read-model freshness when the environment variable is absent.
  const refreshJobsEnabled = options.refreshJobsEnabled ?? process.env.TRACKMCP_ENABLE_REFRESH_JOBS !== "false";
  return async function POST(req: Request) {
  const supabase = getAdmin();
  if (!supabase) return NextResponse.json({ error: "Ingest service is not configured." }, { status: 503 });

  /* TEMPORARY measurement: where a successful ingest spends its time. A real
     integration's call took 1976ms with only 264ms in the key lookup, and the
     success path makes several sequential Supabase calls, so this records the
     running total at each stage. One line per accepted ingest, removed once the
     breakdown is known. */
  const startedAt = performance.now();
  const stages: Record<string, number> = {};
  const mark = (stage: string) => { stages[stage] = Math.round(performance.now() - startedAt); };

  const authorization = req.headers.get("authorization") || "";
  const apiKey = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!apiKey) return NextResponse.json({ error: "Missing API key." }, { status: 401 });

  /* Authenticate before doing any work that costs something. A rejected key
     used to be discovered only after the whole body had been read, parsed and
     normalised event by event, so an unauthenticated caller could make the
     server do 200-400ms of CPU per request - and a burst of those was landing
     on the same single vCPU that answers the health check. Nothing below this
     point runs for a caller we cannot identify. */
  /* TEMPORARY measurement: how long the key lookup itself takes. Rejected
     ingests were arriving at 1 rps and each one cost 300-500ms even after the
     body read was moved below this check, which leaves this query as the only
     work in the path. One line per ingest until the number is known, then it
     comes out. */
  const lookupStarted = performance.now();
  const { data: key, error: keyError } = await supabase
    .from("trackmcp_api_keys")
    .select("id, workspace_id, service_scope, environment_scope, revoked_at")
    .eq("key_hash", hashTrackMCPKey(apiKey))
    .maybeSingle();
  const lookupMs = Math.round(performance.now() - lookupStarted);
  console.warn("TrackMCP ingest key lookup ms", { ms: lookupMs, ok: Boolean(key && !key.revoked_at && !keyError) });
  if (keyError || !key || key.revoked_at) {
    /* Enough to tell one broken integration retrying from a spray, and nothing
       recoverable: a short digest of the presented key, never the key or any
       part of it, plus the record it resolved to when it resolved at all. */
    const keyDigest = hashTrackMCPKey(apiKey).slice(0, 8);
    console.warn("TrackMCP ingest auth rejected", {
      key_digest: keyDigest,
      key_record: key?.id ?? null,
      revoked: Boolean(key?.revoked_at),
      reason: keyError ? "lookup_failed" : key ? "revoked" : "unknown_key",
    });
    if (keyError) console.error("TrackMCP API key lookup failed", { code: keyError.code, message: keyError.message });
    return NextResponse.json({ error: "Invalid or revoked API key." }, { status: 401 });
  }

  let body: unknown;
  try {
    const rawBody = await req.arrayBuffer();
    if (rawBody.byteLength > MAX_REQUEST_BYTES) return invalidBatchResponse(`request exceeds ${MAX_REQUEST_BYTES} bytes`, 0, 413);
    body = JSON.parse(new TextDecoder().decode(rawBody)) as unknown;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || !Array.isArray((body as { events?: unknown }).events)) {
    return invalidBatchResponse("events must be an array", 0);
  }
  mark("body");
  const rawEvents = (body as { events: unknown[] }).events;
  if (rawEvents.length === 0 || rawEvents.length > MAX_BATCH_EVENTS) {
    return invalidBatchResponse(`events must contain 1-${MAX_BATCH_EVENTS} items`, rawEvents.length > MAX_BATCH_EVENTS ? rawEvents.length : 0, 413);
  }

  const normalized: CanonicalTrackMCPEvent[] = [];
  for (const rawEvent of rawEvents) {
    const result = normalizeTrackMCPEvent(rawEvent);
    if (!result.ok) return invalidBatchResponse(result.reason, 1, 400, { errors: result.errors, missing_fields: result.missingFields });
    normalized.push(result.event);
  }
  mark("normalize");
  if (normalized.some((event) => !scopeMatches(event.service, key.service_scope) || !scopeMatches(event.environment, key.environment_scope))) {
    return NextResponse.json({ error: "Telemetry does not match this connection key scope." }, { status: 403 });
  }

  /* Operational metadata is best-effort and fail-open: telemetry acceptance
     must not depend on this non-sensitive bookkeeping column being present
     during a rolling migration. It needs nothing but the key, so it runs
     alongside the rest of the request instead of in front of it. */
  const touchKeyUsage = (async () => {
    try {
      const keyTable = supabase.from("trackmcp_api_keys") as unknown as { update?: (values: Record<string, string>) => { eq: (column: string, value: string) => PromiseLike<{ error?: { code?: string; message?: string } | null }> } };
      if (typeof keyTable.update === "function") {
        const updated = await keyTable.update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
        if (updated?.error) console.error("TrackMCP API key usage update failed", { code: updated.error.code, message: updated.error.message });
      }
    } catch (error) {
      console.error("TrackMCP API key usage update failed", { message: error instanceof Error ? error.message : "unknown error" });
    }
  })();

  const { data: existing, error: existingError } = await supabase
    .from("trackmcp_events")
    .select("event_id")
    .eq("workspace_id", key.workspace_id)
    .in("event_id", normalized.map((event) => event.event_id));
  if (existingError) {
    console.error("TrackMCP duplicate check failed", { code: existingError.code, message: existingError.message });
    return NextResponse.json({ error: "Could not store telemetry." }, { status: 500 });
  }
  mark("dedupe");
  const existingIds = new Set((existing || []).map((row: { event_id: string }) => row.event_id));
  const deduplicated = deduplicateEvents(normalized, existingIds);
  const rows = deduplicated.events.map((event) => {
    const payload = event.payload ? sanitizeIngestPayload(event.payload) : {};
    const payloadSize = event.payload ? new TextEncoder().encode(JSON.stringify(payload)).byteLength : event.payload_size_bytes ?? null;
    return {
    workspace_id: key.workspace_id,
    schema_version: event.schema_version,
    event_id: event.event_id,
    event_type: event.event_type,
    service: event.service,
    environment: event.environment,
    // server_id is UUID-typed in the existing schema; string resource IDs are intentionally not coerced into UUIDs.
    server_id: uuidOrNull(event.server_id),
    deployment_id: event.deployment_id || null,
    server_version: event.server_version || null,
    sdk_version: event.sdk_version || null,
    observation_source: event.observation_source || null,
    direction: event.direction || null,
    transport: event.transport || null,
    protocol_version: event.protocol_version || null,
    mcp_method: event.mcp_method || null,
    request_id: event.request_id || null,
    session_id: event.session_id || null,
    session_id_source: event.session_id_source || null,
    correlation_handle: event.correlation_handle || null,
    correlation_handle_source: event.correlation_handle_source || "missing",
    context: sanitizeIntentText(event.context) || null,
    intent_source: event.intent_source || "missing",
    missing_capability: sanitizeIntentText(event.missing_capability) || null,
    task_id: event.task_id || null,
    workflow_id: event.workflow_id || null,
    client_name: event.client_name || null,
    client_version: event.client_version || null,
    account_key: event.account_key || null,
    account_identity_source: event.account_identity_source || "unresolved",
    account_identity_version: event.account_identity_version || null,
    tool_name: event.tool_name || null,
    tool_description: event.tool_description || null,
    tool_description_hash: event.tool_description_hash || null,
    started_at: event.started_at,
    duration_ms: event.duration_ms ?? null,
    success: event.success ?? null,
    is_error: event.is_error ?? null,
    error_class: event.error_class || null,
    error_code: event.error_code ?? null,
    retry_number: event.retry_number ?? 0,
    result_type: event.result_type || null,
    interaction_id: event.interaction_id || null,
    interaction_link_source: event.interaction_link_source || "missing",
    retry_of_event_id: event.retry_of_event_id || null,
    request_state_hash: event.request_state_hash || null,
    input_request_count: event.input_request_count ?? null,
    input_response_count: event.input_response_count ?? null,
    resource_audience: event.resource_audience || null,
    resource_priority: event.resource_priority ?? null,
    schema_hash: event.schema_hash || null,
    catalog_kind: event.catalog_kind || null,
    catalog_item_count: event.catalog_item_count ?? null,
    catalog_item_name_hashes: event.catalog_item_name_hashes || [],
    catalog_item_uri_hashes: event.catalog_item_uri_hashes || [],
    payload_size_bytes: payloadSize,
    payload_policy: event.payload_policy || null,
    payload,
    };
  });

  /* Every stage below is one HTTP round trip to a database in another region,
     and none of them needs another stage's result: the row shape, the registry
     ids and the derived facts are all computed locally from this request. They
     used to run one after another, which is why an accepted ingest took two
     seconds. Two phases keep the ordering that matters: nothing derived is
     written until the events themselves are stored.

     What a failure leaves behind is the same as before, no more. The events
     write is still the only stage that fails the request, the derived stages
     are still best effort, and the registry placeholder and last-used timestamp
     may now be written before a failed events write - both are idempotent
     bookkeeping and neither is telemetry. There is no transaction across these
     writes and this does not pretend there is. */
  const writeEvents = (async () => {
    if (!rows.length) return null;
    let { error } = await supabase.from("trackmcp_events").upsert(rows, {
      onConflict: "workspace_id,event_id",
      ignoreDuplicates: true,
    });
    // Keep the rolling deployment safe while the reviewed additive migration
    // is pending. Legacy SHA-256 rows remain readable as sha256-v1.
    if (error && isMissingAccountIdentityVersionColumn(error)) {
      const legacyRows = rows.map((row) => Object.fromEntries(Object.entries(row).filter(([field]) => field !== "account_identity_version")));
      ({ error } = await supabase.from("trackmcp_events").upsert(legacyRows, {
        onConflict: "workspace_id,event_id",
        ignoreDuplicates: true,
      }));
    }
    return error ?? null;
  })();

  // Keep catalog refreshes referentially valid without making registry
  // availability a reason to reject otherwise accepted telemetry.
  const writeRegistry = rows.length
    ? ensureServerRegistryRows(supabase, key.workspace_id, rows.map((row) => row.server_id))
    : Promise.resolve();

  const phaseOne = await Promise.all([writeEvents, writeRegistry, touchKeyUsage]);
  const eventsError = phaseOne[0] as { code?: string; message?: string } | null;
  if (eventsError) {
    console.error("TrackMCP ingest failed", { code: eventsError.code, message: eventsError.message });
    return NextResponse.json({ error: "Could not store telemetry." }, { status: 500 });
  }

  mark("write");
  // The derived fact table is opt-in until its reviewed migration is applied.
  // Fact persistence is best-effort and must never turn accepted telemetry into
  // a failed ingest response.
  const derived: Promise<void>[] = [];

  if (rows.length && process.env.TRACKMCP_ENABLE_FACT_WRITES === "true") {
    /* The facts and the action queue both write from locally computed values,
       so the queue does not wait on the facts write - it only needs the same
       facts, which are already in memory. Measured after the first concurrency
       pass, this branch was the largest remaining block: 601ms of the 1335ms. */
    const facts = deduplicated.events.map(projectTrackMCPFact);
    derived.push((async () => {
      const factResult = await persistTrackMCPFacts(supabase, key.workspace_id, facts);
      if (factResult.error) console.error("TrackMCP semantic fact persistence failed", { code: factResult.error.code, message: factResult.error.message });
    })());
    derived.push((async () => {
      const queueResult = await persistTrackMCPActionQueue(supabase, evaluateTrackMCPActionQueue(key.workspace_id, facts));
      if (queueResult.error) console.error("TrackMCP action queue persistence failed", { code: queueResult.error.code, message: queueResult.error.message });
    })());
  }

  // Derived work is opt-in until the reviewed queue migration and external
  // worker are deployed. Never turn accepted telemetry into a failed ingest
  // response merely because a downstream projection is unavailable.
  if (rows.length && refreshJobsEnabled) {
    derived.push((async () => {
      const queued = await enqueueTrackMCPRefreshJobs(supabase, key.workspace_id, new Date(), refreshBatchFingerprint(deduplicated.events.map((event) => event.event_id)));
      if (queued.error) console.error("TrackMCP derived refresh enqueue failed", { code: queued.error.code, message: queued.error.message });
    })());
  }

  if (rows.length) {
    derived.push((async () => {
      const milestone = await recordFirstAcceptedIngest(supabase, key.workspace_id, key.id, rows[0]);
      if (milestone.error) console.error("TrackMCP activation milestone failed", { code: milestone.error.code, message: milestone.error.message });
    })());
  }

  await Promise.all(derived);

  mark("derive");
  console.warn("TrackMCP ingest stages ms", { ...stages, accepted: rows.length, events: normalized.length });
  return NextResponse.json({ accepted: rows.length, ignored_duplicates: deduplicated.ignored, rejected: 0 });
  };
}

export const POST = createIngestHandler();
