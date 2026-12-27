import {
  TRACKMCP_LEGACY_SCHEMA_VERSION,
  TRACKMCP_SCHEMA_VERSION,
  TRACKMCP_ACCOUNT_IDENTITY_VERSION,
  type CanonicalTrackMCPEvent,
  type TrackMCPEvent,
  type TrackMCPEventType,
  type TrackMCPAccountIdentityVersion,
  type TrackMCPCorrelationHandleSource,
  type TrackMCPIntentSource,
  type TrackMCPObservationSource,
  type TrackMCPInteractionLinkSource,
  type TrackMCPResultType,
  type TrackMCPSessionIdSource,
} from "./types.ts";

export const MAX_BATCH_EVENTS = 100;
export const MAX_REQUEST_BYTES = 1024 * 1024;
export const MAX_EVENT_BYTES = 256 * 1024;
export const MAX_PAYLOAD_BYTES = 128 * 1024;
export const MAX_STRING_LENGTH = 2048;
export const MAX_CORRELATION_HANDLE_BYTES = 128;
/** Nested payload bounds protect the last-line server-side ingest boundary. */
export const MAX_INGEST_PAYLOAD_DEPTH = 12;
export const MAX_INGEST_PAYLOAD_KEYS = 64;
export const MAX_INGEST_PAYLOAD_ITEMS = 128;
export const MAX_INGEST_PAYLOAD_NODES = 512;

const EVENT_TYPES: readonly TrackMCPEventType[] = ["protocol", "tool_call", "session", "catalog", "workflow", "custom"];
const DIRECTIONS = ["client_to_server", "server_to_client"] as const;
const TRANSPORTS = ["stdio", "streamable_http", "sse", "custom"] as const;
const PAYLOAD_POLICIES = ["metadata", "redacted", "full"] as const;
const SESSION_ID_SOURCES = ["protocol", "transport_generated", "external", "missing"] as const;
const CORRELATION_HANDLE_SOURCES = ["external", "issued", "missing"] as const;
const OBSERVATION_SOURCES = ["client", "server"] as const;
const INTENT_SOURCES = ["context_parameter", "external_callback", "fallback", "missing"] as const;
const ACCOUNT_IDENTITY_SOURCES = ["resolver", "unresolved"] as const;
const ACCOUNT_IDENTITY_VERSIONS = [TRACKMCP_ACCOUNT_IDENTITY_VERSION] as const;
const RESULT_TYPES = ["complete", "input_required", "task"] as const;
const INTERACTION_LINK_SOURCES = ["request_id", "external", "issued", "missing"] as const;
const INGEST_SENSITIVE_KEYS = new Set([
  "password", "passwd", "secret", "token", "api_key", "apikey", "authorization", "cookie",
  "set_cookie", "access_token", "refresh_token", "private_key", "client_secret", "ssn",
  "credit_card", "card_number",
]);
const INGEST_REDACTED_KEYS = new Set([
  ...INGEST_SENSITIVE_KEYS,
  "email", "email_address", "user_email", "ip", "ip_address", "client_ip", "source_ip", "remote_addr", "remote_address",
  "error", "error_message", "error_description", "exception", "exception_message", "stack", "stack_trace",
]);
const INGEST_BASE64_THRESHOLD = 128;
const TRACKMCP_METADATA_KEYS = new Set([
  "observation_kind", "protocol_observation_kind", "observation_source", "protocol_family",
  "capability_names", "catalog_kind", "repeat_observed", "repeat_group_source",
  "next_tool_selection_observed", "preceding_request_id", "next_cursor_present",
  "cache_ttl_ms", "cache_scope", "completion_value_count", "completion_total",
  "completion_has_more", "subscription_action", "protocol_decision", "protocol_signal",
  "authorization_attempt", "authorization_outcome", "lifecycle_generation",
]);
const TRACKMCP_METADATA_ENUMS: Record<string, ReadonlySet<string>> = {
  observation_kind: new Set(["tool_call_issued", "result_received", "next_tool_selected", "session_started", "session_reconnected", "session_ended", "protocol_request", "protocol_response", "protocol_notification", "catalog_page", "entity_read", "transport_error", "transport_closed"]),
  protocol_observation_kind: new Set(["protocol_request", "protocol_response"]),
  observation_source: new Set(["client", "server", "transport"]),
  protocol_family: new Set(["sampling", "elicitation", "completion", "tasks", "roots", "logging", "control_signal", "resources", "prompts", "tools", "subscriptions", "notifications"]),
  catalog_kind: new Set(["tools", "resources", "resource_templates", "prompts"]),
  repeat_group_source: new Set(["session_id", "correlation_handle"]),
  cache_scope: new Set(["public", "private"]),
  subscription_action: new Set(["listen_requested", "subscribe_requested", "unsubscribe_requested", "subscription_started", "subscription_stopped"]),
  protocol_decision: new Set(["accept", "decline", "cancel"]),
  protocol_signal: new Set(["progress", "cancelled", "catalog_changed", "resource_changed", "prompt_changed", "subscription_started", "subscription_stopped"]),
  authorization_outcome: new Set(["unauthorized", "forbidden"]),
};
const TRACKMCP_METADATA_BOOLEAN_KEYS = new Set(["repeat_observed", "next_tool_selection_observed", "next_cursor_present", "completion_has_more", "authorization_attempt"]);
const TRACKMCP_METADATA_NUMBER_LIMITS: Record<string, number> = {
  cache_ttl_ms: 86_400_000,
  completion_value_count: 32,
  completion_total: 1_000_000,
  lifecycle_generation: 1_000_000,
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EVENT_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const CORRELATION_HANDLE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SENSITIVE_INTENT = /(?:bearer\s+|authorization\s*[:=]|api[_-]?key\s*[:=]|access[_-]?token\s*[:=]|refresh[_-]?token\s*[:=]|password\s*[:=]|secret\s*[:=]|eyJ[A-Za-z0-9_-]+\.|https?:\/\/|\b[^\s@]+@[^\s@]+\.[^\s@]+\b)/i;
const EMAIL_VALUE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const IPV4_VALUE = /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/g;
const IPV6_VALUE = /(?:(?:[0-9a-f]{1,4}:){2,}[0-9a-f:.]{1,})/i;

function containsIpAddress(value: string): boolean {
  if ([...value.matchAll(IPV4_VALUE)].some(([candidate]) => candidate.split(".").every((part) => Number(part) <= 255))) return true;
  return IPV6_VALUE.test(value);
}

export type EventValidationResult =
  | { ok: true; event: CanonicalTrackMCPEvent }
  | { ok: false; reason: string; errors?: string[]; missingFields?: string[]; eventId?: string };

export function deduplicateEvents(events: readonly CanonicalTrackMCPEvent[], existingIds: ReadonlySet<string> = new Set()) {
  const seen = new Set<string>();
  const unique: CanonicalTrackMCPEvent[] = [];
  let ignored = 0;
  for (const event of events) {
    if (seen.has(event.event_id) || existingIds.has(event.event_id)) {
      ignored += 1;
      continue;
    }
    seen.add(event.event_id);
    unique.push(event);
  }
  return { events: unique, ignored };
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizedKey(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/[\s-]+/g, "_").toLowerCase();
}

function ingestMarker(reason: string, originalType: string, extra: Record<string, unknown> = {}) {
  return { __trackmcp_truncated: true, reason, original_type: originalType, ...extra };
}

function safeMetadataString(value: unknown): string | undefined {
  if (typeof value !== "string" || !value || value.length > 128 || /[\u0000-\u001f\u007f]/.test(value)) return undefined;
  if (/(?:bearer\s+|https?:\/\/|@|api[_-]?key\s*[:=]|token\s*[:=])/i.test(value) || containsIpAddress(value)) return undefined;
  return value;
}

/**
 * `_trackmcp` is a reserved metadata namespace. Keep its key and value
 * surface explicit so arbitrary nested objects cannot cross the ingest
 * boundary even when a non-SDK client sends them.
 */
function sanitizeTrackMCPMetadata(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) return {};
  const result: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!TRACKMCP_METADATA_KEYS.has(key)) continue;
    if (TRACKMCP_METADATA_BOOLEAN_KEYS.has(key)) {
      if (typeof raw === "boolean") result[key] = raw;
      continue;
    }
    const enumValues = TRACKMCP_METADATA_ENUMS[key];
    if (enumValues) {
      if (typeof raw === "string" && enumValues.has(raw)) result[key] = raw;
      continue;
    }
    if (key === "capability_names") {
      if (Array.isArray(raw)) {
        const names = raw.map(safeMetadataString).filter((name): name is string => Boolean(name)).slice(0, 16);
        if (names.length) result[key] = [...new Set(names)];
      } else if (typeof raw === "string") {
        const names = raw.split(",").map((name) => safeMetadataString(name.trim())).filter((name): name is string => Boolean(name)).slice(0, 16);
        if (names.length) result[key] = [...new Set(names)];
      }
      continue;
    }
    if (key === "preceding_request_id") {
      const safe = safeMetadataString(raw);
      if (safe) result[key] = safe;
      continue;
    }
    const limit = TRACKMCP_METADATA_NUMBER_LIMITS[key];
    if (limit !== undefined && typeof raw === "number" && Number.isInteger(raw) && Number.isFinite(raw) && raw >= 0 && raw <= limit) result[key] = raw;
  }
  return result;
}

type IngestBudget = { nodes: number };

function scrubIngestValue(value: unknown, depth = 0, seen = new WeakSet<object>(), budget: IngestBudget = { nodes: 0 }): unknown {
  budget.nodes += 1;
  if (budget.nodes > MAX_INGEST_PAYLOAD_NODES) return ingestMarker("max_payload_nodes", typeof value);
  if (typeof value === "string") {
    if (/(?:authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|password|secret)\s*[:=]\s*\S+/i.test(value)) return "[redacted]";
    if (/\bbearer\s+[A-Za-z0-9._~+/-]+=*/i.test(value)) return "[redacted]";
    const dataUri = value.match(/^data:([^;,]+)?(?:;base64)?,/i);
    if (dataUri) return ingestMarker("binary", "string", { media_type: dataUri[1] || "application/octet-stream" });
    if (value.length >= INGEST_BASE64_THRESHOLD && /^[A-Za-z0-9+/_-]+={0,2}$/.test(value)) return ingestMarker("binary", "string", { original_bytes: Math.floor(value.length * 0.75) });
    if (EMAIL_VALUE.test(value)) return ingestMarker("personal_data", "string");
    if (containsIpAddress(value)) return ingestMarker("network_address", "string");
    if (/\bhttps?:\/\//i.test(value)) return ingestMarker("resource_uri", "string");
    try {
      const url = new URL(value);
      if (url.username || url.password || [...url.searchParams.keys()].some((key) => INGEST_SENSITIVE_KEYS.has(normalizedKey(key)))) return ingestMarker("resource_uri", "string");
    } catch {
      // Ordinary strings are retained.
    }
    return value;
  }
  if (value === null || typeof value === "number" || typeof value === "boolean") return value;
  if (depth >= MAX_INGEST_PAYLOAD_DEPTH) return ingestMarker("max_payload_depth", Array.isArray(value) ? "array" : "object");
  if (!value || typeof value !== "object") return ingestMarker("binary", typeof value);
  if (seen.has(value)) return ingestMarker("circular", Array.isArray(value) ? "array" : "object");
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      const items = value.slice(0, MAX_INGEST_PAYLOAD_ITEMS).map((item) => scrubIngestValue(item, depth + 1, seen, budget));
      if (value.length > MAX_INGEST_PAYLOAD_ITEMS) items.push(ingestMarker("max_payload_items", "array"));
      return items;
    }
    const result: Record<string, unknown> = {};
    const entries = Object.entries(value);
    for (const [key, child] of entries.slice(0, MAX_INGEST_PAYLOAD_KEYS)) {
      if (key === "_trackmcp") {
        const metadata = sanitizeTrackMCPMetadata(child);
        if (Object.keys(metadata).length) result[key] = metadata;
      } else if (INGEST_REDACTED_KEYS.has(normalizedKey(key))) {
        result[key] = "[redacted]";
      } else {
        result[key] = scrubIngestValue(child, depth + 1, seen, budget);
      }
    }
    if (entries.length > MAX_INGEST_PAYLOAD_KEYS) result.__trackmcp_truncated = true;
    return result;
  } finally {
    seen.delete(value);
  }
}

/** Last-line defense for payload fields received from non-SDK clients. */
export function sanitizeIngestPayload(value: Record<string, unknown>): Record<string, unknown> {
  try {
    const sanitized = scrubIngestValue(value);
    return isRecord(sanitized) ? sanitized : {};
  } catch {
    return { __trackmcp_truncated: true, reason: "unsupported", original_type: "object" };
  }
}

function isString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_STRING_LENGTH;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && Number.isFinite(value) && value >= 0;
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === "string" && ISO_TIMESTAMP.test(value) && Number.isFinite(Date.parse(value));
}

function checkOptionalStrings(event: Record<string, unknown>): string | undefined {
  const fields = [
    "schema_version", "server_id", "deployment_id", "server_version", "sdk_version", "protocol_version",
    "mcp_method", "request_id", "session_id", "task_id", "workflow_id", "client_name", "client_version",
    "tool_name", "tool_description", "tool_description_hash", "error_class", "schema_hash", "correlation_handle", "context", "missing_capability",
    "interaction_id", "interaction_link_source", "retry_of_event_id", "request_state_hash",
  ];
  for (const field of fields) {
    if (event[field] !== undefined && event[field] !== null && !isString(event[field])) return `${field} must be a non-empty string`;
  }
  return undefined;
}

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** Intent is optional context, never a place for credentials or direct identity. */
export function sanitizeIntentText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (!text || byteLength(text) > MAX_STRING_LENGTH || SENSITIVE_INTENT.test(text)) return undefined;
  return text;
}

export function normalizeTrackMCPEvent(value: unknown): EventValidationResult {
  if (!isRecord(value)) return { ok: false, reason: "event must be an object", errors: ["event must be an object"], missingFields: [] };
  const event = value as Partial<TrackMCPEvent> & Record<string, unknown>;
  const eventId = typeof event.event_id === "string" ? event.event_id : undefined;
  // Collect every missing required field before returning so a caller fixing a
  // hand-written payload sees the whole list in one response instead of one
  // field per attempt.
  const requiredErrors: string[] = [];
  const missingFields: string[] = [];
  if (!eventId || !EVENT_ID.test(eventId)) {
    requiredErrors.push("event_id must be a non-empty valid identifier");
    missingFields.push("event_id");
  }
  const rawEventType = (event as Record<string, unknown>).event_type;
  if (typeof rawEventType !== "string" || !EVENT_TYPES.includes(rawEventType as TrackMCPEventType)) {
    requiredErrors.push("event_type is not supported");
    if (rawEventType === undefined || rawEventType === null || rawEventType === "") missingFields.push("event_type");
  }
  for (const field of ["service", "environment"] as const) {
    if (!isString(event[field])) {
      requiredErrors.push(`${field} must be a non-empty string`);
      missingFields.push(field);
    }
  }
  if (!isIsoTimestamp(event.started_at)) {
    requiredErrors.push("started_at must be an ISO-8601 timestamp");
    missingFields.push("started_at");
  }
  if (requiredErrors.length) {
    return {
      ok: false,
      reason: requiredErrors.join("; "),
      errors: requiredErrors,
      missingFields,
      eventId,
    };
  }
  const optionalStringError = checkOptionalStrings(event);
  if (optionalStringError) return { ok: false, reason: optionalStringError, eventId };
  if (event.schema_version !== undefined && event.schema_version !== null && event.schema_version !== TRACKMCP_SCHEMA_VERSION && event.schema_version !== TRACKMCP_LEGACY_SCHEMA_VERSION) {
    return { ok: false, reason: "schema_version is unsupported", eventId };
  }
  if (event.observation_source !== undefined && event.observation_source !== null && !OBSERVATION_SOURCES.includes(event.observation_source as TrackMCPObservationSource)) {
    return { ok: false, reason: "observation_source is unsupported", eventId };
  }
  if (event.schema_version === TRACKMCP_SCHEMA_VERSION && !OBSERVATION_SOURCES.includes(event.observation_source as TrackMCPObservationSource)) {
    return { ok: false, reason: "observation_source is required for versioned events", eventId };
  }
  if (event.direction !== undefined && event.direction !== null && !DIRECTIONS.includes(event.direction as typeof DIRECTIONS[number])) return { ok: false, reason: "direction is unsupported", eventId };
  if (event.transport !== undefined && event.transport !== null && !TRANSPORTS.includes(event.transport as typeof TRANSPORTS[number])) return { ok: false, reason: "transport is unsupported", eventId };
  if (event.payload_policy !== undefined && event.payload_policy !== null && !PAYLOAD_POLICIES.includes(event.payload_policy as typeof PAYLOAD_POLICIES[number])) return { ok: false, reason: "payload_policy is unsupported", eventId };
  if (event.session_id_source !== undefined && event.session_id_source !== null && !SESSION_ID_SOURCES.includes(event.session_id_source as TrackMCPSessionIdSource)) return { ok: false, reason: "session_id_source is unsupported", eventId };
  if (event.correlation_handle_source !== undefined && event.correlation_handle_source !== null && !CORRELATION_HANDLE_SOURCES.includes(event.correlation_handle_source as TrackMCPCorrelationHandleSource)) return { ok: false, reason: "correlation_handle_source is unsupported", eventId };
  if (event.correlation_handle !== undefined && event.correlation_handle !== null) {
    if (typeof event.correlation_handle !== "string" || !CORRELATION_HANDLE.test(event.correlation_handle) || byteLength(event.correlation_handle) > MAX_CORRELATION_HANDLE_BYTES || /(?:bearer(?:\s|[_:-])|eyJ[A-Za-z0-9_-]+\.|@|https?:\/\/|:\/\/|^sk[-_])/i.test(event.correlation_handle)) return { ok: false, reason: "correlation_handle must be a bounded opaque handle", eventId };
    if (event.correlation_handle_source !== "external" && event.correlation_handle_source !== "issued") return { ok: false, reason: "correlation_handle_source is required when correlation_handle is present", eventId };
  }
  if (event.intent_source !== undefined && event.intent_source !== null && !INTENT_SOURCES.includes(event.intent_source as TrackMCPIntentSource)) return { ok: false, reason: "intent_source is unsupported", eventId };
  if (event.account_identity_source !== undefined && event.account_identity_source !== null && !ACCOUNT_IDENTITY_SOURCES.includes(event.account_identity_source as "resolver" | "unresolved")) return { ok: false, reason: "account_identity_source is unsupported", eventId };
  if (event.account_identity_version !== undefined && event.account_identity_version !== null && !ACCOUNT_IDENTITY_VERSIONS.includes(event.account_identity_version as TrackMCPAccountIdentityVersion)) return { ok: false, reason: "account_identity_version is unsupported", eventId };
  if (event.account_key !== undefined && event.account_key !== null && (typeof event.account_key !== "string" || !/^[0-9a-f]{64}$/.test(event.account_key))) return { ok: false, reason: "account_key must be a SHA-256 hex identifier", eventId };
  if (event.account_key && event.account_identity_source !== "resolver") return { ok: false, reason: "account_identity_source is required for account_key", eventId };
  if (event.account_identity_version && !event.account_key) return { ok: false, reason: "account_identity_version requires account_key", eventId };
  const context = sanitizeIntentText(event.context);
  if (event.context !== undefined && event.context !== null && !context) return { ok: false, reason: "context must be bounded and privacy-safe", eventId };
  if (event.intent_source !== undefined && event.intent_source !== null && event.intent_source !== "missing" && !context) return { ok: false, reason: "context is required for intent_source", eventId };
  if (context && event.intent_source === "missing") return { ok: false, reason: "intent_source cannot be missing when context is present", eventId };
  if (event.missing_capability !== undefined && event.missing_capability !== null && !sanitizeIntentText(event.missing_capability)) return { ok: false, reason: "missing_capability must be bounded and privacy-safe", eventId };
  if ((event.correlation_handle_source === "external" || event.correlation_handle_source === "issued") && typeof event.correlation_handle !== "string") return { ok: false, reason: "correlation_handle is required for its source", eventId };
  for (const field of ["duration_ms", "retry_number", "payload_size_bytes"] as const) {
    if (event[field] !== undefined && event[field] !== null && !isNonNegativeInteger(event[field])) return { ok: false, reason: `${field} must be a non-negative integer`, eventId };
  }
  if (event.error_code !== undefined && event.error_code !== null && (!Number.isInteger(event.error_code) || !Number.isFinite(event.error_code))) return { ok: false, reason: "error_code must be an integer", eventId };
  if (event.result_type !== undefined && event.result_type !== null && !RESULT_TYPES.includes(event.result_type as TrackMCPResultType)) return { ok: false, reason: "result_type is unsupported", eventId };
  if (event.task_status !== undefined && event.task_status !== null && !["working", "input_required", "completed", "failed", "cancelled", "expired"].includes(event.task_status as string)) return { ok: false, reason: "task_status is unsupported", eventId };
  if (event.result_type === "task" && (typeof event.task_id !== "string" || !event.task_id)) return { ok: false, reason: "task result_type requires task_id", eventId };
  if (event.interaction_link_source !== undefined && event.interaction_link_source !== null && !INTERACTION_LINK_SOURCES.includes(event.interaction_link_source as TrackMCPInteractionLinkSource)) return { ok: false, reason: "interaction_link_source is unsupported", eventId };
  if (event.interaction_id !== undefined && event.interaction_id !== null && event.interaction_link_source === "missing") return { ok: false, reason: "interaction_link_source cannot be missing when interaction_id is present", eventId };
  if (event.interaction_link_source !== undefined && event.interaction_link_source !== null && event.interaction_link_source !== "missing" && typeof event.interaction_id !== "string") return { ok: false, reason: "interaction_id is required for interaction_link_source", eventId };
  if (event.retry_of_event_id !== undefined && event.retry_of_event_id !== null && (typeof event.retry_of_event_id !== "string" || !EVENT_ID.test(event.retry_of_event_id))) return { ok: false, reason: "retry_of_event_id must be a valid event identifier", eventId };
  if (event.request_state_hash !== undefined && event.request_state_hash !== null && (typeof event.request_state_hash !== "string" || !/^[0-9a-f]{64}$/.test(event.request_state_hash))) return { ok: false, reason: "request_state_hash must be a SHA-256 hex hash", eventId };
  for (const field of ["input_request_count", "input_response_count"] as const) {
    if (event[field] !== undefined && event[field] !== null && (!isNonNegativeInteger(event[field]) || event[field] > 100)) return { ok: false, reason: `${field} must be between 0 and 100`, eventId };
  }
  if (event.resource_audience !== undefined && event.resource_audience !== null && event.resource_audience !== "user" && event.resource_audience !== "assistant") return { ok: false, reason: "resource_audience is unsupported", eventId };
  if (event.resource_priority !== undefined && event.resource_priority !== null && (typeof event.resource_priority !== "number" || !Number.isFinite(event.resource_priority) || event.resource_priority < 0 || event.resource_priority > 1)) return { ok: false, reason: "resource_priority must be between 0 and 1", eventId };
  for (const field of ["success", "is_error"] as const) {
    if (event[field] !== undefined && event[field] !== null && typeof event[field] !== "boolean") return { ok: false, reason: `${field} must be a boolean`, eventId };
  }
  if (event.payload !== undefined && event.payload !== null && !isRecord(event.payload)) return { ok: false, reason: "payload must be an object", eventId };
  /* Clients on an SDK before the explicit listing map send "resources/templates"
     for resources/templates/list: the method minus "/list", which is not a
     catalogue kind. Rejecting it made those events vanish, so templates were
     never recorded for anyone already in the field. Understand it instead and
     count it, so how many old clients still call this way stays visible. */
  const rawCatalogKind = event.catalog_kind as string | undefined;
  const legacyCatalogKind = rawCatalogKind === "resources/templates" ? "resource_templates" as const : null;
  const catalogKind = legacyCatalogKind ?? rawCatalogKind;
  if (catalogKind !== undefined && catalogKind !== null && !["tools", "resources", "resource_templates", "prompts"].includes(catalogKind as string)) return { ok: false, reason: "catalog_kind is unsupported", eventId };
  if (event.catalog_item_count !== undefined && event.catalog_item_count !== null && !isNonNegativeInteger(event.catalog_item_count)) return { ok: false, reason: "catalog_item_count must be a non-negative integer", eventId };
  for (const field of ["catalog_item_name_hashes", "catalog_item_uri_hashes"] as const) {
    if (event[field] !== undefined && event[field] !== null && (!Array.isArray(event[field]) || event[field].length > 128 || event[field].some((hash) => typeof hash !== "string" || !/^[0-9a-f]{64}$/.test(hash)))) return { ok: false, reason: `${field} must contain at most 128 SHA-256 hashes`, eventId };
  }

  // Older clients sometimes emitted catalog hashes without the newer typed
  // catalog fields. Recover only from the bounded MCP method and hash arrays;
  // never inspect or infer names, URIs, payloads, or business meaning. Read
  // methods are included so privacy-safe entity projections are not lost when
  // an older SDK omitted the optional catalog_kind field.
  /* A list method only names a catalogue kind when the event is a catalogue
     event. Stamping a kind onto a protocol event for the same method produced an
     observation with a kind and no count, and the snapshot builder keeps the
     newest observation per kind - so an empty one could outrank the listing it
     sat next to, on a timestamp tie it won by arriving first. Reads keep their
     inference on any event type: entity projections depend on it. */
  const method = event.mcp_method as string | undefined;
  const inferredCatalogKind = !event.catalog_kind
    ? (event.event_type === "catalog"
      ? ({
        "tools/list": "tools",
        "resources/list": "resources",
        "resources/templates/list": "resource_templates",
        "prompts/list": "prompts",
      } as const)[method as "tools/list" | "resources/list" | "resources/templates/list" | "prompts/list"]
      : undefined)
      ?? ({
        "resources/read": "resources",
        "prompts/get": "prompts",
      } as const)[method as "resources/read" | "prompts/get"]
    : undefined;
  const inferredCatalogCount = event.event_type === "catalog" && event.catalog_item_count === undefined
    ? Math.max(Array.isArray(event.catalog_item_name_hashes) ? event.catalog_item_name_hashes.length : 0, Array.isArray(event.catalog_item_uri_hashes) ? event.catalog_item_uri_hashes.length : 0)
    : undefined;
  const normalized = {
    ...event,
    ...(inferredCatalogKind ? { catalog_kind: inferredCatalogKind } : {}),
    ...(legacyCatalogKind ? { catalog_kind: legacyCatalogKind } : {}),
    ...(inferredCatalogCount !== undefined ? { catalog_item_count: inferredCatalogCount } : {}),
    ...(context ? { context, intent_source: event.intent_source || "context_parameter" } : { intent_source: "missing" }),
    ...(event.missing_capability ? { missing_capability: sanitizeIntentText(event.missing_capability) } : {}),
    ...(event.account_key ? { account_identity_version: event.account_identity_version || TRACKMCP_ACCOUNT_IDENTITY_VERSION } : {}),
    schema_version: event.schema_version || TRACKMCP_LEGACY_SCHEMA_VERSION,
  } as CanonicalTrackMCPEvent;
  if (legacyCatalogKind) console.warn("TrackMCP catalog legacy kind mapped", JSON.stringify({ event_id: eventId, method: typeof event.mcp_method === "string" ? event.mcp_method : null, from: "resources/templates", to: legacyCatalogKind }));
  const serialized = JSON.stringify(normalized);
  if (!serialized || byteLength(serialized) > MAX_EVENT_BYTES) return { ok: false, reason: `event exceeds ${MAX_EVENT_BYTES} bytes`, eventId };
  if (normalized.payload !== undefined && byteLength(JSON.stringify(normalized.payload)) > MAX_PAYLOAD_BYTES) {
    return { ok: false, reason: `payload exceeds ${MAX_PAYLOAD_BYTES} bytes`, eventId };
  }
  return { ok: true, event: normalized };
}
