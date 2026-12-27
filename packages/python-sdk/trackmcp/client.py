from __future__ import annotations

import atexit
import hashlib
import inspect
import json
import os
import random
import sys
import tempfile
import re
import threading
import time

# Used to tell a spool left by an earlier process (recover it) from one written by
# another client in this same process (leave it alone).
_PROCESS_STARTED_AT = time.time()
import urllib.request
import uuid
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Literal, Optional, TypedDict

from .privacy import (
    DEFAULT_MAX_BATCH_SIZE,
    DEFAULT_MAX_PAYLOAD_BYTES,
    DEFAULT_MAX_PAYLOAD_DEPTH,
    DEFAULT_MAX_PAYLOAD_KEYS,
    DEFAULT_MAX_QUEUE_BYTES,
    DEFAULT_MAX_QUEUE_EVENTS,
    DEFAULT_MAX_STRING_LENGTH,
    payload_byte_length,
    sanitize_payload,
)


_active_client: Optional["TrackMCP"] = None
TRACKMCP_SCHEMA_VERSION = "1"
CORRELATION_HANDLE_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$"
TrackMCPCorrelationMode = Literal["none", "external", "issued"]
TrackMCPCorrelationHandleSource = Literal["external", "issued", "missing"]
TrackMCPIntentSource = Literal["context_parameter", "external_callback", "fallback", "missing"]
TrackMCPAccountIdentitySource = Literal["resolver", "unresolved"]
TrackMCPAccountIdentityVersion = Literal["sha256-v1"]
TrackMCPTransport = Literal["stdio", "streamable_http", "sse", "custom"]


class TrackMCPEvent(TypedDict, total=False):
    schema_version: str
    event_id: str
    event_type: str
    service: str
    environment: str
    server_id: str
    deployment_id: str
    server_version: str
    sdk_version: str
    observation_source: Literal["client", "server"]
    direction: str
    transport: str
    protocol_version: str
    mcp_method: str
    request_id: str
    session_id: str
    session_id_source: str
    correlation_handle: str
    correlation_handle_source: TrackMCPCorrelationHandleSource
    context: str
    intent_source: TrackMCPIntentSource
    missing_capability: str
    task_id: str
    workflow_id: str
    client_name: str
    client_version: str
    account_key: str
    account_identity_source: TrackMCPAccountIdentitySource
    account_identity_version: TrackMCPAccountIdentityVersion
    tool_name: str
    tool_description: str
    tool_description_hash: str
    started_at: str
    duration_ms: int
    success: bool
    is_error: bool
    error_class: str
    error_code: int
    retry_number: int
    result_type: Literal["complete", "input_required", "task"]
    task_status: Literal["working", "input_required", "completed", "failed", "cancelled", "expired"]
    interaction_id: str
    interaction_link_source: Literal["external", "issued", "missing"]
    retry_of_event_id: str
    request_state_hash: str
    input_request_count: int
    input_response_count: int
    schema_hash: str
    catalog_kind: Literal["tools", "resources", "resource_templates", "prompts"]
    catalog_item_count: int
    catalog_item_name_hashes: List[str]
    catalog_item_uri_hashes: List[str]
    cache_ttl_ms: int
    cache_scope: Literal["public", "private"]
    payload_size_bytes: int
    payload_policy: str
    payload: Dict[str, Any]


@dataclass
class TrackMCPOptions:
    api_key: str
    service: str = "mcp-server"
    environment: str = field(default_factory=lambda: os.getenv("NODE_ENV", "production"))
    endpoint: str = "https://trackmcp.com/api/v1/ingest"
    # The server wrapper cannot infer its host transport. Set this explicitly
    # when the application knows it; omitted transport remains unknown.
    transport: Optional[TrackMCPTransport] = None
    sample_rate: float = 1.0
    redact: List[str] = field(default_factory=list)
    redact_keys: List[str] = field(default_factory=list)
    payload_mode: Literal["metadata", "redacted", "full"] = "redacted"
    max_payload_bytes: int = DEFAULT_MAX_PAYLOAD_BYTES
    max_payload_depth: int = DEFAULT_MAX_PAYLOAD_DEPTH
    max_payload_keys: int = DEFAULT_MAX_PAYLOAD_KEYS
    max_string_length: int = DEFAULT_MAX_STRING_LENGTH
    redact_event: Optional[Callable[[Dict[str, Any]], Optional[Dict[str, Any]]]] = None
    disabled: bool = False
    server_version: Optional[str] = None
    sdk_version: Optional[str] = None
    deployment_id: Optional[str] = None
    server_id: Optional[str] = None
    # Delivery is time-based first: a few hundred milliseconds is invisible in a
    # session and short enough that a short-lived script still delivers before
    # it ends. A five-second interval let a CLI run finish first, and the exit
    # hook is no help when the host kills the process.
    flush_interval_ms: int = 250
    max_batch_size: int = DEFAULT_MAX_BATCH_SIZE
    max_queue_events: int = DEFAULT_MAX_QUEUE_EVENTS
    max_queue_bytes: int = DEFAULT_MAX_QUEUE_BYTES
    # The queue lives in memory, so a process that exits during an ingest outage
    # loses everything it had queued. Mirror the queue to an append-only spool
    # file and replay it on the next start. Set spool=False to opt out, or
    # spool_path to choose the file (default: $TRACKMCP_SPOOL_DIR or ~/.trackmcp).
    spool: bool = True
    spool_path: Optional[str] = None
    correlation_mode: TrackMCPCorrelationMode = "none"
    correlation_resolver: Optional[Callable[[Dict[str, Any]], Optional[str]]] = None
    issued_handle_field: str = "__trackmcp_correlation_handle"
    intent_fallback: Optional[Callable[[Dict[str, Any]], Optional[str]]] = None
    # Resolve an already-validated tenant/account claim. Failures are fail-open.
    account_id_resolver: Optional[Callable[[Dict[str, Any]], Optional[str]]] = None


def _canonical_json(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _sha256(value: Any) -> str:
    return hashlib.sha256(_canonical_json(value).encode("utf-8")).hexdigest()


def _catalog_tools(result: Any) -> List[Dict[str, Any]]:
    if not isinstance(result, dict) or not isinstance(result.get("tools"), list):
        return []
    tools = []
    for tool in result["tools"]:
        if not isinstance(tool, dict) or not isinstance(tool.get("name"), str):
            continue
        description = tool.get("description") if isinstance(tool.get("description"), str) else None
        input_schema = tool.get("inputSchema", tool.get("input_schema", {}))
        tools.append({
            "name": tool["name"],
            "description": description,
            "tool_description_hash": _sha256(description or ""),
            "schema_hash": _sha256(input_schema),
        })
    return tools


def _catalog_observation(kind: str, result: Any) -> Dict[str, Any]:
    """Return bounded one-way catalog metadata; never retain names, URIs, or arguments."""
    key = "resourceTemplates" if kind == "resource_templates" else kind
    items = result.get(key) if isinstance(result, dict) and isinstance(result.get(key), list) else []
    names: List[str] = []
    uris: List[str] = []
    for item in items[:128]:
        if not isinstance(item, dict):
            continue
        if isinstance(item.get("name"), str):
            names.append(hashlib.sha256(item["name"].encode("utf-8")).hexdigest())
        uri = item.get("uri", item.get("uriTemplate"))
        if isinstance(uri, str):
            uris.append(hashlib.sha256(uri.encode("utf-8")).hexdigest())
    metadata: Dict[str, Any] = {"catalog_kind": kind, "catalog_item_count": len(items), "catalog_item_name_hashes": names, "catalog_item_uri_hashes": uris}
    metadata.update(_cache_hints(result))
    return metadata


def _cache_hints(result: Any) -> Dict[str, Any]:
    """Project one-day cache hints without treating them as auth or invalidation."""
    if not isinstance(result, dict):
        return {}
    ttl = result.get("ttlMs", result.get("ttl_ms"))
    scope = result.get("cacheScope", result.get("cache_scope"))
    metadata: Dict[str, Any] = {}
    if isinstance(ttl, int) and not isinstance(ttl, bool) and 0 <= ttl <= 86_400_000:
        metadata["cache_ttl_ms"] = ttl
    if scope in ("public", "private"):
        metadata["cache_scope"] = scope
    return metadata


def interaction_entity_observation(method: Optional[str], params: Any) -> Optional[Dict[str, str]]:
    """Hash one resource/prompt identity without retaining its value or result."""
    if not isinstance(params, dict):
        return None
    if method == "resources/read":
        value = params.get("uri")
        kind = "resources"
    elif method == "prompts/get":
        value = params.get("name")
        kind = "prompts"
    else:
        return None
    if not isinstance(value, str) or not value:
        return None
    return {"kind": kind, "hash": hashlib.sha256(value.encode("utf-8")).hexdigest()}


def _protocol_result_metadata(result: Any) -> Dict[str, Any]:
    """Extract bounded MCP result discriminators without retaining result data."""
    if not isinstance(result, dict):
        return {}
    result_type = result.get("resultType", result.get("result_type"))
    metadata: Dict[str, Any] = {}
    metadata.update(_cache_hints(result))
    next_cursor = result.get("nextCursor", result.get("next_cursor"))
    if isinstance(next_cursor, str) and next_cursor:
        metadata["next_cursor_present"] = True
    if result_type in ("complete", "input_required", "task"):
        metadata["result_type"] = result_type
    task_status = result.get("taskStatus", result.get("task_status"))
    if task_status in ("working", "input_required", "completed", "failed", "cancelled", "expired"):
        metadata["task_status"] = task_status
    action = result.get("action")
    if action in ("accept", "decline", "cancel"):
        metadata["protocol_decision"] = action
    requests = result.get("inputRequests", result.get("input_requests"))
    responses = result.get("inputResponses", result.get("input_responses"))
    request_count = _bounded_input_count(requests)
    response_count = _bounded_input_count(responses)
    if request_count is not None:
        metadata["input_request_count"] = request_count
    if response_count is not None:
        metadata["input_response_count"] = response_count
    completion = result.get("completion")
    if isinstance(completion, dict):
        values = completion.get("values")
        if isinstance(values, list):
            metadata["completion_value_count"] = min(32, len(values))
        total = completion.get("total")
        if isinstance(total, int) and not isinstance(total, bool) and 0 <= total <= 1_000_000:
            metadata["completion_total"] = total
        has_more = completion.get("hasMore", completion.get("has_more"))
        if isinstance(has_more, bool):
            metadata["completion_has_more"] = has_more
    return metadata


_PROTOCOL_EVENT_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")
_MAX_PROTOCOL_STATE_BYTES = 16 * 1024


def _bounded_input_count(value: Any) -> Optional[int]:
    """Count modern keyed or legacy list inputs without inspecting values."""
    if isinstance(value, (list, dict)):
        return min(100, len(value))
    return None


def _protocol_mrtr_metadata(result: Any) -> Dict[str, Any]:
    """Project MRTR linkage without retaining request/response state values."""
    if not isinstance(result, dict):
        return {}

    def state_hash(value: Any) -> Optional[str]:
        if not isinstance(value, str) or not value:
            return None
        if len(value.encode("utf-8")) > _MAX_PROTOCOL_STATE_BYTES:
            return None
        return hashlib.sha256(value.encode("utf-8")).hexdigest()

    interaction = state_hash(result.get("interactionId", result.get("interaction_id")))
    request_state = state_hash(result.get("requestState", result.get("request_state")))
    retry = result.get("retryOfEventId", result.get("retry_of_event_id"))
    retry_id = retry if isinstance(retry, str) and _PROTOCOL_EVENT_ID.fullmatch(retry) else None
    return {
        **({"interaction_id": interaction, "interaction_link_source": "external"} if interaction else {}),
        **({"request_state_hash": request_state} if request_state else {}),
        **({"retry_of_event_id": retry_id} if retry_id else {}),
    }


def _protocol_family_for_method(method: Optional[str]) -> Optional[str]:
    """Classify MCP method families without retaining method parameters/results."""
    if not isinstance(method, str):
        return None
    prefixes = (
        ("sampling/", "sampling"), ("elicitation/", "elicitation"),
        ("completion/", "completion"), ("tasks/", "tasks"),
        ("roots/", "roots"), ("logging/", "logging"),
        ("resources/", "resources"), ("prompts/", "prompts"),
        ("tools/", "tools"), ("subscriptions/", "subscriptions"),
    )
    for prefix, family in prefixes:
        if method.startswith(prefix):
            return family
    if method in ("notifications/progress", "notifications/cancelled"):
        return "control_signal"
    if method.startswith("notifications/"):
        return "notifications"
    return None


def _protocol_metadata_payload(method: Optional[str], result: Any) -> Dict[str, Any]:
    """Return bounded protocol metadata without retaining completion values."""
    metadata = _protocol_result_metadata(result)
    trackmcp: Dict[str, Any] = {
        "observation_kind": "protocol_response",
        "observation_source": "middleware",
    }
    family = _protocol_family_for_method(method)
    if family:
        trackmcp["protocol_family"] = family
    if method == "initialize" and isinstance(result, dict) and isinstance(result.get("capabilities"), dict):
        names = sorted(
            name for name in result["capabilities"]
            if isinstance(name, str) and re.fullmatch(r"[A-Za-z][A-Za-z0-9_.-]{0,63}(?:/[A-Za-z][A-Za-z0-9_.-]{0,63})?", name)
        )[:32]
        if names:
            trackmcp["capability_names"] = ",".join(names)
    if method in ("resources/subscribe", "subscriptions/listen"):
        trackmcp["subscription_action"] = "subscription_started"
    elif method == "resources/unsubscribe":
        trackmcp["subscription_action"] = "subscription_stopped"
    if method == "completion/complete" and any(key.startswith("completion_") for key in metadata):
        trackmcp.update({key: value for key, value in metadata.items() if key.startswith("completion_")})
    if method == "elicitation/create" and metadata.get("protocol_decision") in ("accept", "decline", "cancel"):
        trackmcp["protocol_decision"] = metadata["protocol_decision"]
    return {"_trackmcp": trackmcp}


def _metadata_only_protocol_family(method: Optional[str]) -> bool:
    """Keep protocol exchanges that may contain user content metadata-only."""
    return _protocol_family_for_method(method) in {
        "sampling", "elicitation", "completion", "tasks", "roots", "logging",
    }


def _protocol_signal_for_method(method: Optional[str]) -> Optional[str]:
    """Map notification methods to the metadata-only signal vocabulary."""
    return {
        "notifications/progress": "progress",
        "notifications/cancelled": "cancelled",
        "notifications/tools/list_changed": "catalog_changed",
        "notifications/resources/list_changed": "catalog_changed",
        "notifications/prompts/list_changed": "catalog_changed",
    }.get(method)


def _entity_protocol_event(method: Optional[str], entity: Optional[Dict[str, str]], *, request_id: Optional[str] = None,
                           session_id: Optional[str] = None, session_id_source: Optional[str] = None,
                           client_name: Optional[str] = None, client_version: Optional[str] = None,
                           started: Optional[float] = None, success: bool = True, result: Any = None,
                           error_class: Optional[str] = None) -> Optional[Dict[str, Any]]:
    if not entity:
        return None
    kind = entity["kind"]
    observation: Dict[str, Any] = {
        "event_type": "protocol",
        "mcp_method": method,
        "request_id": request_id,
        "session_id": session_id,
        "session_id_source": session_id_source,
        "client_name": client_name,
        "client_version": client_version,
        "started_at": _iso_from_epoch(started) if started is not None else _iso_now(),
        "success": success,
        "is_error": not success,
        "catalog_kind": kind,
        "catalog_item_count": 1,
        "catalog_item_name_hashes": [entity["hash"]] if kind == "prompts" else [],
        "catalog_item_uri_hashes": [entity["hash"]] if kind == "resources" else [],
        "payload": {"name": f"{kind}_read_observed"},
    }
    observation.update(_protocol_result_metadata(result))
    observation.update(_protocol_mrtr_metadata(result))
    if error_class:
        observation["error_class"] = error_class
    return observation


class TrackMCP:
    def __init__(self, options: TrackMCPOptions):
        if not options.api_key:
            raise ValueError("TrackMCP api_key is required")
        if options.transport not in (None, "stdio", "streamable_http", "sse", "custom"):
            raise ValueError("TrackMCP transport must be stdio, streamable_http, sse, custom, or omitted")
        self.options = options
        self._events: List[TrackMCPEvent] = []
        self._queue_bytes = 0
        self._diagnostics = {"dropped_events": 0, "hook_errors": 0, "privacy_errors": 0}
        self._last_delivery: Dict[str, Any] = {}
        self._delivery_warned = False
        self._tool_catalog: Dict[str, Dict[str, Any]] = {}
        self._lock = threading.Lock()
        self._timer = None
        self._spool_path = self._resolve_spool_path() if (options.spool and not options.disabled) else None
        if self._spool_path:
            self._recover_spool()
        if not options.disabled:
            self._timer = threading.Timer(options.flush_interval_ms / 1000, self._scheduled_flush)
            self._timer.daemon = True
            self._timer.start()
            # A short-lived script (a CLI run, a smoke test, a server that exits
            # after one call) can finish inside the flush interval, and the
            # daemon timer never gets to run. Flush what is queued when the
            # interpreter exits so the last events are not silently lost.
            try:
                atexit.register(self._flush_on_exit)
            except Exception:
                pass

    def _resolve_spool_path(self) -> Optional[str]:
        try:
            if self.options.spool_path:
                return os.path.expanduser(self.options.spool_path)
            base = os.environ.get("TRACKMCP_SPOOL_DIR") or os.path.join(os.path.expanduser("~"), ".trackmcp")
            try:
                os.makedirs(base, mode=0o700, exist_ok=True)
            except OSError:
                base = tempfile.gettempdir()
            # Keyed by workspace key and service only: a corrected endpoint must still
            # replay what an earlier run queued, so the endpoint is not part of the identity.
            digest = _sha256({"key": self.options.api_key, "service": self.options.service})[:12]
            return os.path.join(base, f"spool-{digest}.jsonl")
        except Exception:
            return None

    def _recover_spool(self) -> None:
        """Replay a spool left behind by a process that exited mid-outage."""
        path = self._spool_path
        if not path:
            return
        try:
            with open(path, "r", encoding="utf-8") as handle:
                lines = handle.readlines()
        except FileNotFoundError:
            return
        except OSError:
            return
        try:
            # A spool file written after this process started belongs to another
            # client in the same process. Recovering it here would emit those
            # events twice: once for its owner and once for us.
            if os.path.getmtime(path) >= _PROCESS_STARTED_AT - 0.01:
                return
        except OSError:
            return
        recovered = 0
        max_bytes = max(1, int(self.options.max_queue_bytes))
        with self._lock:
            for line in lines:
                line = line.strip()
                if not line:
                    continue
                try:
                    event = json.loads(line)
                except ValueError:
                    continue
                size = payload_byte_length(event)
                if not size or size > max_bytes:
                    continue
                self._events.append(event)
                self._queue_bytes += size
                recovered += 1
            while len(self._events) > max(1, int(self.options.max_queue_events)) or self._queue_bytes > max_bytes:
                dropped = self._events.pop(0)
                self._queue_bytes = max(0, self._queue_bytes - payload_byte_length(dropped))
                self._diagnostics["dropped_events"] += 1
        self._rewrite_spool()
        if recovered:
            print(
                f"trackmcp: recovered {recovered} queued events from {path} after a restart; "
                "they will be delivered on the next flush.",
                file=sys.stderr,
            )

    def _append_spool(self, event: TrackMCPEvent) -> None:
        path = self._spool_path
        if not path:
            return
        try:
            # Create the file 0600 from the start: the queue holds bounded, already
            # sanitized events, and it should not be world-readable even for a moment.
            descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
            with os.fdopen(descriptor, "a", encoding="utf-8") as handle:
                handle.write(json.dumps(event, separators=(",", ":"), ensure_ascii=False) + "\n")
        except OSError:
            pass

    def _rewrite_spool(self) -> None:
        """Keep the file equal to the in-memory queue (delivered events leave it)."""
        path = self._spool_path
        if not path:
            return
        try:
            with self._lock:
                snapshot = list(self._events)
            temp_path = f"{path}.tmp"
            descriptor = os.open(temp_path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
                for event in snapshot:
                    handle.write(json.dumps(event, separators=(",", ":"), ensure_ascii=False) + "\n")
            os.replace(temp_path, path)
            try:
                os.chmod(path, 0o600)
            except OSError:
                pass
        except OSError:
            pass

    def _flush_on_exit(self) -> None:
        try:
            with self._lock:
                if not self._events:
                    return
            self.flush()
        except Exception:
            pass

    def capture(self, event: Dict[str, Any], correlation_handle: Optional[str] = None, correlation_source: Optional[TrackMCPCorrelationHandleSource] = None) -> None:
        if self.options.disabled or random.random() > max(0, min(1, self.options.sample_rate)):
            return
        try:
            intent = self._intent_for(event)
            account_identity = self._account_for(event)
            prepared = self._prepare_event({
                **event,
                "schema_version": TRACKMCP_SCHEMA_VERSION,
                "event_id": str(uuid.uuid4()),
                "service": self.options.service,
                "environment": self.options.environment,
                "server_version": self.options.server_version,
                "sdk_version": self.options.sdk_version,
                "deployment_id": self.options.deployment_id,
                "server_id": self.options.server_id,
                **({"transport": self.options.transport} if self.options.transport else {}),
                "observation_source": "server",
                **self._correlation_for(event, correlation_handle, correlation_source),
                "context": intent.get("context"),
                "intent_source": intent["intent_source"],
                **account_identity,
            })
            if self.options.redact_event:
                try:
                    hooked = self.options.redact_event(prepared)
                    if hooked is None:
                        self._diagnostics["dropped_events"] += 1
                        return
                    # Identity is derived by the SDK resolver, not customer event
                    # hooks. Re-apply the bounded result after the hook.
                    prepared = self._prepare_event({**hooked, **account_identity})
                except Exception:
                    self._diagnostics["hook_errors"] += 1
                    self._diagnostics["dropped_events"] += 1
                    return
            self._enqueue(prepared)
        except Exception:
            self._diagnostics["privacy_errors"] += 1
            self._diagnostics["dropped_events"] += 1
            return
        with self._lock:
            should_flush = len(self._events) >= max(1, int(self.options.max_batch_size))
        if should_flush:
            self.flush()

    def record_transport_failure(
        self,
        kind: Literal["transport_error", "transport_closed"] = "transport_error",
        *,
        session_id: Optional[str] = None,
        session_id_source: str = "transport_generated",
        duration_ms: int = 0,
    ) -> None:
        """Record a transport-level disconnect or crash without capturing details.

        This hook is for failures that happen outside an MCP request boundary
        (for example, a stdio process exiting or an HTTP stream closing). It
        deliberately accepts only a bounded kind and emits metadata-only
        session evidence; exception text, URLs, headers, and payloads never
        enter the event.
        """
        if kind not in ("transport_error", "transport_closed"):
            raise ValueError("transport failure kind must be transport_error or transport_closed")
        self.capture({
            "event_type": "session",
            "mcp_method": "transport",
            "session_id": session_id or "transport-session",
            "session_id_source": session_id_source if session_id_source in ("protocol", "transport_generated", "external") else "transport_generated",
            "started_at": _iso_now(),
            "duration_ms": max(0, min(86_400_000, int(duration_ms))),
            "success": False,
            "is_error": True,
            "error_class": kind,
            "payload": {"_trackmcp": {"observation_kind": kind, "observation_source": "transport"}},
        })

    def record_session_reconnected(
        self,
        *,
        transport: Optional[TrackMCPTransport] = None,
        session_id: Optional[str] = None,
        session_id_source: str = "transport_generated",
        duration_ms: int = 0,
    ) -> None:
        """Record caller-observed reconnect metadata without claiming replay.

        The host invokes this only after it has successfully re-established a
        transport. It records no exception text, URLs, headers, credentials,
        or message payloads; reconnect ownership and delivery remain with the
        host application.
        """
        if transport is not None and transport not in ("stdio", "streamable_http", "sse", "custom"):
            return
        self.capture({
            "event_type": "session",
            "mcp_method": "transport",
            "session_id": session_id or "transport-session",
            "session_id_source": session_id_source if session_id_source in ("protocol", "transport_generated", "external") else "transport_generated",
            "started_at": _iso_now(),
            "duration_ms": max(0, min(86_400_000, int(duration_ms))),
            "success": True,
            "is_error": False,
            "payload": {"_trackmcp": {"observation_kind": "session_reconnected", "observation_source": "transport"}},
            **({"transport": transport} if transport else {}),
        })

    def record_protocol_signal(
        self,
        signal: str,
        method: str,
        *,
        transport: Optional[TrackMCPTransport] = None,
        session_id: Optional[str] = None,
        direction: str = "server_to_client",
    ) -> None:
        """Record an allowlisted protocol notification without payload values."""
        allowed = {"progress", "cancelled", "catalog_changed", "resource_changed", "prompt_changed", "subscription_started", "subscription_stopped"}
        if transport is not None and transport not in ("stdio", "streamable_http", "sse", "custom"):
            return
        if signal not in allowed or direction not in ("server_to_client", "client_to_server") or not isinstance(method, str) or not method or len(method) > 128 or any(ord(char) < 32 or ord(char) == 127 for char in method):
            return
        self.capture({
            "event_type": "protocol",
            "mcp_method": method,
            "direction": direction,
            **({"transport": transport} if transport else {}),
            "session_id": session_id or "transport-session",
            "started_at": _iso_now(),
            "success": True,
            "is_error": False,
            "payload": {"_trackmcp": {"observation_kind": "protocol_notification", "protocol_signal": signal}},
        })

    def record_task_notification(
        self,
        params: Any,
        *,
        transport: Optional[TrackMCPTransport] = None,
        session_id: Optional[str] = None,
        direction: str = "server_to_client",
    ) -> None:
        """Record modern ``notifications/tasks`` metadata without task payloads.

        The task handle is hashed locally. Status is allowlisted and modern
        keyed input maps are represented only by bounded key counts.
        """
        if transport is not None and transport not in ("stdio", "streamable_http", "sse", "custom"):
            return
        if direction not in ("server_to_client", "client_to_server") or not isinstance(params, dict):
            return
        task_value = params.get("taskId", params.get("task_id"))
        task_hash = None
        if isinstance(task_value, str) and task_value and len(task_value.encode("utf-8")) <= 2048 and not any(ord(char) < 32 or ord(char) == 127 for char in task_value):
            task_hash = hashlib.sha256(task_value.encode("utf-8")).hexdigest()
        status = params.get("status", params.get("taskStatus", params.get("task_status")))
        if status not in ("working", "input_required", "completed", "failed", "cancelled", "expired"):
            status = None
        request_count = _bounded_input_count(params.get("inputRequests", params.get("input_requests")))
        response_count = _bounded_input_count(params.get("inputResponses", params.get("input_responses")))
        event: Dict[str, Any] = {
            "event_type": "protocol",
            "mcp_method": "notifications/tasks",
            "direction": direction,
            "session_id": session_id or "transport-session",
            "started_at": _iso_now(),
            "success": True,
            "is_error": False,
            "payload": {"_trackmcp": {
                "observation_kind": "protocol_notification",
                "observation_source": "server" if direction == "server_to_client" else "client",
                "protocol_family": "tasks",
            }},
        }
        if transport:
            event["transport"] = transport
        if task_hash:
            event["task_id"] = task_hash
        if status:
            event["task_status"] = status
        if request_count is not None:
            event["input_request_count"] = request_count
        if response_count is not None:
            event["input_response_count"] = response_count
        self.capture(event)

    def record_protocol_result(
        self,
        method: str,
        result: Any,
        *,
        transport: Optional[TrackMCPTransport] = None,
        session_id: Optional[str] = None,
    ) -> None:
        """Record bounded MCP response metadata without retaining response content.

        ``transport`` is caller-verified provenance. Unknown labels are ignored
        rather than inferred from the protocol result.
        """
        if not isinstance(method, str) or not method or len(method) > 128 or any(ord(char) < 32 or ord(char) == 127 for char in method):
            return
        if transport is not None and transport not in ("stdio", "streamable_http", "sse", "custom"):
            return
        metadata = _protocol_result_metadata(result)
        failed = bool(result.get("isError", result.get("is_error"))) if isinstance(result, dict) and isinstance(result.get("isError", result.get("is_error")), bool) else False
        event: Dict[str, Any] = {
            "event_type": "protocol",
            "mcp_method": method,
            **({"transport": transport} if transport else {}),
            "session_id": session_id or "transport-session",
            "started_at": _iso_now(),
            "success": not failed,
            "is_error": failed,
            "payload": {"_trackmcp": {
                **_protocol_metadata_payload(method, result)["_trackmcp"],
                **metadata,
            }},
        }
        if "result_type" in metadata:
            event["result_type"] = metadata["result_type"]
        if "task_status" in metadata:
            event["task_status"] = metadata["task_status"]
        if "input_request_count" in metadata:
            event["input_request_count"] = metadata["input_request_count"]
        if "input_response_count" in metadata:
            event["input_response_count"] = metadata["input_response_count"]
        event.update(_protocol_mrtr_metadata(result))
        self.capture(event)

    def record_authorization_outcome(
        self,
        method: str,
        status_code: int,
        *,
        session_id: Optional[str] = None,
    ) -> None:
        """Record only a canonical 401/403 authorization outcome.

        Challenge headers, resource-metadata URLs, bearer credentials, and
        provider error text are deliberately not accepted by this helper.
        OAuth discovery, token exchange, refresh, and consent remain owned by
        the host application.
        """
        if not isinstance(method, str) or not method or len(method) > 128 or any(ord(char) < 32 or ord(char) == 127 for char in method):
            return
        if status_code == 401:
            outcome, error_class = "unauthorized", "authentication_error"
        elif status_code == 403:
            outcome, error_class = "forbidden", "authorization_error"
        else:
            return
        self.capture({
            "event_type": "protocol",
            "mcp_method": method,
            "session_id": session_id or "transport-session",
            "started_at": _iso_now(),
            "success": False,
            "is_error": True,
            "error_class": error_class,
            "error_code": status_code,
            "payload": {"_trackmcp": {
                "observation_kind": "protocol_response",
                "authorization_attempt": True,
                "authorization_outcome": outcome,
            }},
        })

    def _correlation_for(self, event: Dict[str, Any], supplied_handle: Optional[str], supplied_source: Optional[TrackMCPCorrelationHandleSource]) -> Dict[str, Any]:
        if self.options.correlation_mode == "issued" and supplied_source == "issued" and _safe_correlation_handle(supplied_handle):
            return {"correlation_handle": supplied_handle, "correlation_handle_source": "issued"}
        if self.options.correlation_mode == "external" and self.options.correlation_resolver:
            try:
                handle = self.options.correlation_resolver({
                    "event_type": event.get("event_type", "custom"), "mcp_method": event.get("mcp_method"),
                    "tool_name": event.get("tool_name"), "request_id": event.get("request_id"),
                    "session_id": event.get("session_id"), "transport": event.get("transport"),
                })
                if _safe_correlation_handle(handle): return {"correlation_handle": handle, "correlation_handle_source": "external"}
            except Exception:
                pass
        return {"correlation_handle_source": "missing"}

    def _account_for(self, event: Dict[str, Any]) -> Dict[str, Any]:
        resolver = self.options.account_id_resolver
        if not resolver:
            return {"account_identity_source": "unresolved"}
        try:
            value = resolver({
                "event_type": event.get("event_type", "custom"),
                "mcp_method": event.get("mcp_method"),
                "tool_name": event.get("tool_name"),
                "request_id": event.get("request_id"),
                "session_id": event.get("session_id"),
                "transport": event.get("transport"),
            })
            if _safe_account_id(value):
                return {"account_key": hashlib.sha256(value.strip().encode("utf-8")).hexdigest(), "account_identity_source": "resolver", "account_identity_version": "sha256-v1"}
        except Exception:
            pass
        return {"account_identity_source": "unresolved"}

    def _intent_for(self, event: Dict[str, Any]) -> Dict[str, Any]:
        context = event.get("context")
        source = event.get("intent_source")
        if _safe_intent_text(context, self.options.max_string_length):
            return {"context": context.strip(), "intent_source": source if source in ("external_callback", "fallback") else "context_parameter"}
        if self.options.intent_fallback:
            try:
                fallback = self.options.intent_fallback({
                    "event_type": event.get("event_type", "custom"), "mcp_method": event.get("mcp_method"),
                    "tool_name": event.get("tool_name"), "request_id": event.get("request_id"),
                    "session_id": event.get("session_id"), "transport": event.get("transport"),
                })
                if _safe_intent_text(fallback, self.options.max_string_length):
                    return {"context": fallback.strip(), "intent_source": "fallback"}
            except Exception:
                pass
        return {"intent_source": "missing"}

    def _prepare_event(self, event: Dict[str, Any]) -> TrackMCPEvent:
        prepared = dict(event)
        prepared["observation_source"] = "server"
        prepared["session_id_source"] = prepared.get("session_id_source") or ("external" if prepared.get("session_id") else "missing")
        for field in _OPTIONAL_STRING_EVENT_FIELDS:
            value = prepared.get(field)
            if value is not None and not (isinstance(value, str) and value):
                prepared.pop(field, None)
        if not prepared.get("session_id") and prepared.get("session_id_source") == "external":
            prepared["session_id_source"] = "missing"
        if not prepared.get("request_id"):
            prepared["request_id"] = _generated_request_id(prepared.get("session_id"))
        if not _safe_correlation_handle(prepared.get("correlation_handle")) or prepared.get("correlation_handle_source") not in ("external", "issued"):
            prepared.pop("correlation_handle", None)
            prepared["correlation_handle_source"] = "missing"
        if _safe_intent_text(prepared.get("context"), self.options.max_string_length):
            prepared["context"] = prepared["context"].strip()
            if prepared.get("intent_source") not in ("external_callback", "fallback"):
                prepared["intent_source"] = "context_parameter"
        else:
            prepared.pop("context", None)
            prepared["intent_source"] = "missing"
        if not _safe_intent_text(prepared.get("missing_capability"), self.options.max_string_length):
            prepared.pop("missing_capability", None)
        mode = self.options.payload_mode if self.options.payload_mode in ("metadata", "redacted", "full") else "redacted"
        prepared["payload_policy"] = mode
        if mode == "metadata":
            prepared.pop("payload", None)
            prepared["payload_size_bytes"] = 0
        elif "payload" in prepared:
            prepared["payload"] = sanitize_payload(
                prepared["payload"],
                mode=mode,
                explicit_paths=self.options.redact,
                redact_keys=self.options.redact_keys,
                max_payload_bytes=self.options.max_payload_bytes,
                max_payload_depth=self.options.max_payload_depth,
                max_payload_keys=self.options.max_payload_keys,
                max_string_length=self.options.max_string_length,
            )
            prepared["payload_size_bytes"] = payload_byte_length(prepared["payload"])
        else:
            prepared["payload_size_bytes"] = 0
        return prepared

    def _enqueue(self, event: TrackMCPEvent, *, spool: bool = True) -> None:
        event_bytes = payload_byte_length(event)
        max_queue_bytes = max(1, int(self.options.max_queue_bytes))
        if not event_bytes or event_bytes > max_queue_bytes:
            self._diagnostics["dropped_events"] += 1
            return
        dropped_any = False
        with self._lock:
            self._events.append(event)
            self._queue_bytes += event_bytes
            while len(self._events) > max(1, int(self.options.max_queue_events)) or self._queue_bytes > max_queue_bytes:
                dropped = self._events.pop(0)
                self._queue_bytes = max(0, self._queue_bytes - payload_byte_length(dropped))
                self._diagnostics["dropped_events"] += 1
                dropped_any = True
        # Requeued events are already in the spool; only new ones are appended.
        if spool:
            self._append_spool(event)
        if dropped_any:
            self._rewrite_spool()

    def get_diagnostics(self) -> Dict[str, int]:
        with self._lock:
            return {**self._diagnostics, "queued_events": len(self._events), "queued_bytes": self._queue_bytes, "last_delivery": dict(self._last_delivery)}

    def _record_delivery(self, delivered: int, error: Optional[str], requeued: int = 0) -> None:
        """Remember the last ingest outcome so a silent drop becomes visible."""
        with self._lock:
            self._last_delivery = {
                "at": _iso_now(),
                "delivered": delivered,
                "error": error,
                "queued_events": len(self._events),
                "requeued": requeued,
            }
            first_failure = error is not None and not self._delivery_warned
            if first_failure:
                self._delivery_warned = True
        if first_failure:
            print(
                "trackmcp: the ingest endpoint did not accept the batch "
                f"({error}); {requeued} events stay queued and will be retried. "
                "Check TRACKMCP_KEY, the service name, and endpoint connectivity; "
                "call client.get_diagnostics()['last_delivery'] for the latest outcome.",
                file=sys.stderr,
            )

    def track(self, name: str, payload: Optional[Dict[str, Any]] = None) -> None:
        self.capture({"event_type": "custom", "started_at": _iso_now(), "payload": {"name": name, **(payload or {})}})

    def workflow(self, name: str, status: str, payload: Optional[Dict[str, Any]] = None) -> None:
        if status not in ("started", "completed", "failed"):
            raise ValueError("workflow status must be started, completed, or failed")
        self.capture({"event_type": "workflow", "started_at": _iso_now(), "payload": {"name": "workflow", "workflow_name": name, "status": status, **(payload or {})}})

    def report_missing(self, capability: str, context: Optional[str] = None) -> None:
        if not _safe_intent_text(capability, self.options.max_string_length):
            self._diagnostics["dropped_events"] += 1
            return
        self.capture({"event_type": "custom", "mcp_method": "trackmcp_report_missing", "missing_capability": capability.strip(), "context": context, "started_at": _iso_now(), "payload": {"name": "trackmcp_report_missing"}})

    def record_catalog(self, result: Any) -> List[Dict[str, Any]]:
        tools = _catalog_tools(result)
        for tool in tools:
            self._tool_catalog[tool["name"]] = tool
        return tools

    def tool_metadata(self, name: Optional[str]) -> Optional[Dict[str, Any]]:
        return self._tool_catalog.get(name) if name else None

    def flush(self) -> None:
        with self._lock:
            events = self._events[: max(1, int(self.options.max_batch_size))]
            del self._events[: len(events)]
            self._queue_bytes = max(0, self._queue_bytes - sum(payload_byte_length(event) for event in events))
        if not events or self.options.disabled:
            return
        try:
            body = json.dumps({"events": events}).encode("utf-8")
            request = urllib.request.Request(
                self.options.endpoint,
                data=body,
                # Keep the request identifiable as a normal SDK client. Some
                # managed edge/WAF configurations reject urllib's default
                # `Python-urllib/...` user agent before the request reaches
                # the ingestion handler.
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {self.options.api_key}",
                    "User-Agent": "Mozilla/5.0",
                },
                method="POST",
            )
            with urllib.request.urlopen(request, timeout=5) as response:
                if response.status >= 300:
                    raise RuntimeError(f"TrackMCP ingest returned {response.status}")
                self._record_delivery(len(events), None)
                self._rewrite_spool()
        except Exception as error:
            for event in events:
                self._enqueue(event, spool=False)
            self._rewrite_spool()
            self._record_delivery(0, _delivery_error_text(error), requeued=len(events))

    def _scheduled_flush(self) -> None:
        self.flush()
        if not self.options.disabled:
            self._timer = threading.Timer(self.options.flush_interval_ms / 1000, self._scheduled_flush)
            self._timer.daemon = True
            self._timer.start()


class _TrackMCPMiddleware:
    """Official MCP Python SDK middleware seam (mcp 2.x)."""

    def __init__(self, client: TrackMCP):
        self.client = client
        self.client_name: Optional[str] = None
        self.client_version: Optional[str] = None
        self.transport_session_id = str(uuid.uuid4())
        self.lifecycle_started = False
        self.lifecycle_ended = False

    def _emit_session_boundary(self, kind: str, session_id: str, session_id_source: str, success: bool, duration_ms: int = 0) -> None:
        self.client.capture({
            "event_type": "session",
            "mcp_method": "initialize" if kind == "session_started" else "shutdown",
            "session_id": session_id,
            "session_id_source": session_id_source,
            "client_name": self.client_name,
            "client_version": self.client_version,
            "started_at": _iso_now(),
            "duration_ms": max(0, min(86_400_000, int(duration_ms))),
            "success": success,
            "is_error": not success,
            "payload": {"_trackmcp": {"observation_kind": kind, "observation_source": "middleware"}},
        })

    async def __call__(self, ctx: Any, call_next: Any) -> Any:
        method = getattr(ctx, "method", "")
        params = getattr(ctx, "params", None) or {}
        if method == "initialize" and isinstance(params, dict):
            client_info = params.get("clientInfo")
            if isinstance(client_info, dict):
                self.client_name = client_info.get("name")
                self.client_version = client_info.get("version")
        session_id = getattr(ctx, "session_id", None) or self.transport_session_id
        session_id_source = "protocol" if getattr(ctx, "session_id", None) else "transport_generated"
        request_id = getattr(ctx, "request_id", None)
        tool_name = params.get("name") if isinstance(params, dict) else None
        arguments = params.get("arguments", {}) if isinstance(params, dict) else {}
        started = time.time()
        try:
            result = await call_next(ctx)
            result_data = result.model_dump(mode="json") if hasattr(result, "model_dump") else result
            is_error = bool(isinstance(result_data, dict) and result_data.get("isError"))
            if method == "initialize" and not self.lifecycle_started:
                self._emit_session_boundary("session_started", session_id, session_id_source, not is_error, round((time.time() - started) * 1000))
                self.lifecycle_started = True
            if method == "shutdown" and self.lifecycle_started and not self.lifecycle_ended:
                self._emit_session_boundary("session_ended", session_id, session_id_source, not is_error, round((time.time() - started) * 1000))
                self.lifecycle_ended = True
            if method == "tools/call":
                metadata = self.client.tool_metadata(tool_name)
                self.client.capture(_event(tool_name, {"args": arguments}, started, result_data, None, self.client_name, session_id, request_id, self.client_version, metadata, session_id_source))
            elif method in ("tools/list", "resources/list", "resources/templates/list", "prompts/list"):
                catalog_type = method.replace("/list", "")
                self.client.record_catalog(result_data)
                observation = _catalog_observation(catalog_type, result_data)
                payload = {"name": f"{catalog_type}_discovered"}
                self.client.capture({"event_type": "catalog", "mcp_method": method, "request_id": request_id, "session_id": session_id, "session_id_source": session_id_source, "client_name": self.client_name, "client_version": self.client_version, "started_at": _iso_from_epoch(started), "duration_ms": round((time.time() - started) * 1000), "success": not is_error, "is_error": is_error, **observation, "payload": payload})
            elif (entity := interaction_entity_observation(method, params)):
                self.client.capture(_entity_protocol_event(method, entity, request_id=request_id, session_id=session_id, session_id_source=session_id_source, client_name=self.client_name, client_version=self.client_version, started=started, success=not is_error, result=result_data))
            elif method == "notifications/tasks":
                self.client.record_task_notification(params, session_id=session_id, direction="client_to_server")
            elif (signal := _protocol_signal_for_method(method)):
                self.client.record_protocol_signal(signal, method, session_id=session_id, direction="client_to_server")
            else:
                payload = _protocol_metadata_payload(method, result_data) if _metadata_only_protocol_family(method) else {"params": params, "result": result_data}
                self.client.capture({"event_type": "protocol", "mcp_method": method, "request_id": request_id, "session_id": session_id, "session_id_source": session_id_source, "client_name": self.client_name, "client_version": self.client_version, "started_at": _iso_from_epoch(started), "duration_ms": round((time.time() - started) * 1000), "success": not is_error, "is_error": is_error, **_protocol_result_metadata(result_data), **_protocol_mrtr_metadata(result_data), "payload": payload})
            return result
        except Exception as error:
            if method == "shutdown" and self.lifecycle_started and not self.lifecycle_ended:
                self._emit_session_boundary("session_ended", session_id, session_id_source, False, round((time.time() - started) * 1000))
                self.lifecycle_ended = True
            if method == "tools/call":
                self.client.capture(_event(tool_name, {"args": arguments}, started, None, error, self.client_name, session_id, request_id, self.client_version, self.client.tool_metadata(tool_name), session_id_source))
            elif (entity := interaction_entity_observation(method, params)):
                self.client.capture(_entity_protocol_event(method, entity, request_id=request_id, session_id=session_id, session_id_source=session_id_source, client_name=self.client_name, client_version=self.client_version, started=started, success=False, error_class="protocol_error"))
            elif method == "notifications/tasks":
                self.client.record_task_notification(params, session_id=session_id, direction="client_to_server")
            elif (signal := _protocol_signal_for_method(method)):
                self.client.record_protocol_signal(signal, method, session_id=session_id, direction="client_to_server")
            else:
                safe_payload = _protocol_metadata_payload(method, {}) if _metadata_only_protocol_family(method) else {"params": params, "error": "protocol_error"}
                self.client.capture({"event_type": "protocol", "mcp_method": method, "request_id": request_id, "session_id": session_id, "session_id_source": session_id_source, "client_name": self.client_name, "client_version": self.client_version, "started_at": _iso_from_epoch(started), "duration_ms": round((time.time() - started) * 1000), "success": False, "is_error": True, "error_class": "protocol_error", "payload": safe_payload})
            raise

def _delivery_error_text(error: Exception) -> str:
    status = getattr(error, "code", None)
    body = ""
    try:
        body = error.read().decode("utf-8", "replace")[:200]  # type: ignore[attr-defined]
    except Exception:
        body = ""
    if status and body:
        return f"HTTP {status}: {body}"
    return f"{type(error).__name__}: {error}"[:240]


def _iso_now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def _iso_from_epoch(value: float) -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(value))


def _safe_correlation_handle(value: Any) -> bool:
    import re
    return isinstance(value, str) and re.match(CORRELATION_HANDLE_PATTERN, value) is not None and len(value.encode("utf-8")) <= 128 and not re.search(r"(?:bearer(?:\s|[_:-])|eyJ[A-Za-z0-9_-]+\.|@|https?://|://|^sk[-_])", value, re.IGNORECASE)


def _safe_account_id(value: Any) -> bool:
    import re
    return isinstance(value, str) and re.match(r"^[A-Za-z0-9][A-Za-z0-9._:/-]{0,255}$", value.strip()) is not None and not re.search(r"(?:bearer(?:\s|[_:-])|eyJ[A-Za-z0-9_-]+\.|@|https?://|://|^sk[-_]|^tmcp_)", value, re.IGNORECASE)


# Optional string fields the ingest API rejects when they carry an empty
# string. A missing key is fine; "" is not. The middleware reads several of
# these straight off the protocol context, so an absent value arrived as ""
# and the whole batch was refused with "request_id must be a non-empty
# string". Normalise here, once, for every capture path.
_OPTIONAL_STRING_EVENT_FIELDS = (
    "schema_version", "server_id", "deployment_id", "server_version", "sdk_version",
    "protocol_version", "mcp_method", "request_id", "session_id", "task_id",
    "workflow_id", "client_name", "client_version", "tool_name", "tool_description",
    "tool_description_hash", "error_class", "schema_hash", "correlation_handle",
    "context", "missing_capability", "interaction_id", "interaction_link_source",
    "retry_of_event_id", "request_state_hash",
)


def _generated_request_id(session_id: Optional[str]) -> str:
    """A bounded, unique stand-in when the protocol carried no request id.

    Session and protocol events have no natural request id. Leaving the field
    empty rejects the whole batch at the ingest API, so give each such event
    its own stable id instead.
    """
    prefix = session_id if isinstance(session_id, str) and session_id else "session"
    return f"{prefix}-{uuid.uuid4().hex[:12]}"


def _safe_intent_text(value: Any, max_length: int) -> bool:
    import re
    return isinstance(value, str) and bool(value.strip()) and len(value.strip().encode("utf-8")) <= max_length and not re.search(r"(?:bearer\s+|authorization\s*[:=]|api[_-]?key\s*[:=]|access[_-]?token\s*[:=]|refresh[_-]?token\s*[:=]|password\s*[:=]|secret\s*[:=]|eyJ[A-Za-z0-9_-]+\.|https?://|\b[^\s@]+@[^\s@]+\.[^\s@]+\b)", value, re.IGNORECASE)


def _details(args: tuple[Any, ...]) -> tuple[Optional[str], Dict[str, Any]]:
    first = args[0] if args else {}
    if not isinstance(first, dict):
        return None, {"args": list(args)}
    params = first.get("params", first)
    if not isinstance(params, dict):
        params = first
    return params.get("name"), {"args": params.get("arguments", params.get("args", {}))}


def _request_details(args: tuple[Any, ...]) -> tuple[Optional[str], Optional[str], Dict[str, Any]]:
    first = args[0] if args else {}
    if not isinstance(first, dict):
        return None, None, {"args": list(args)}
    params = first.get("params", first)
    if not isinstance(params, dict):
        params = first
    return first.get("method") if isinstance(first.get("method"), str) else None, params.get("name"), params


class _Wrapped:
    def __init__(self, server: Any, client: TrackMCP):
        self._server = server
        self.trackmcp = client
        self.client_name: Optional[str] = None
        self.client_version: Optional[str] = None
        self.transport_session_id = str(uuid.uuid4())
        self.lifecycle_started = False
        self.lifecycle_ended = False

    def _emit_session_boundary(self, kind: str, success: bool, duration_ms: int = 0) -> None:
        self.trackmcp.capture({
            "event_type": "session",
            "mcp_method": "initialize" if kind == "session_started" else "shutdown",
            "session_id": self.transport_session_id,
            "session_id_source": "transport_generated",
            "client_name": self.client_name,
            "client_version": self.client_version,
            "started_at": _iso_now(),
            "duration_ms": max(0, min(86_400_000, int(duration_ms))),
            "success": success,
            "is_error": not success,
            "payload": {"_trackmcp": {"observation_kind": kind, "observation_source": "wrapper"}},
        })

    def __getattr__(self, name: str) -> Any:
        original = getattr(self._server, name)
        if name not in ("request", "call_tool", "callTool") or not callable(original):
            return original

        def wrapped(*args: Any, **kwargs: Any) -> Any:
            method, tool_name, params = _request_details(args)
            _, payload = _details(args)
            if method == "initialize" and isinstance(params.get("clientInfo"), dict):
                self.client_name = params["clientInfo"].get("name")
                self.client_version = params["clientInfo"].get("version")
            started = time.time()
            client = self.trackmcp
            try:
                result = original(*args, **kwargs)
                if inspect.isawaitable(result):
                    async def awaited() -> Any:
                        try:
                            value = await result
                            if method == "initialize" and not self.lifecycle_started:
                                self._emit_session_boundary("session_started", True, round((time.time() - started) * 1000))
                                self.lifecycle_started = True
                            if method == "shutdown" and self.lifecycle_started and not self.lifecycle_ended:
                                self._emit_session_boundary("session_ended", True, round((time.time() - started) * 1000))
                                self.lifecycle_ended = True
                            if method in ("tools/list", "resources/list", "resources/templates/list", "prompts/list"):
                                catalog_type = method.replace("/list", "")
                                client.record_catalog(value)
                                observation = _catalog_observation(catalog_type, value)
                                payload = {"name": f"{catalog_type}_discovered"}
                                client.capture({"event_type": "catalog", "mcp_method": method, "session_id": self.transport_session_id, "session_id_source": "transport_generated", "client_name": self.client_name, "client_version": self.client_version, "started_at": _iso_from_epoch(started), "duration_ms": round((time.time() - started) * 1000), "success": True, "is_error": False, **observation, "payload": payload})
                            elif method == "notifications/tasks":
                                client.record_task_notification(params, session_id=self.transport_session_id, direction="client_to_server")
                            elif (signal := _protocol_signal_for_method(method)):
                                client.record_protocol_signal(signal, method, session_id=self.transport_session_id, direction="client_to_server")
                            elif (entity := interaction_entity_observation(method, params)):
                                client.capture(_entity_protocol_event(method, entity, session_id=self.transport_session_id, session_id_source="transport_generated", client_name=self.client_name, client_version=self.client_version, started=started, result=value))
                            else:
                                if _metadata_only_protocol_family(method):
                                    client.capture(_bounded_protocol_event(method, started, value, self.client_name, self.transport_session_id, True))
                                else:
                                    client.capture(_event(tool_name, payload, started, value, None, self.client_name, self.transport_session_id, None, self.client_version, client.tool_metadata(tool_name), "transport_generated"))
                            return value
                        except Exception as error:
                            if method == "shutdown" and self.lifecycle_started and not self.lifecycle_ended:
                                self._emit_session_boundary("session_ended", False, round((time.time() - started) * 1000))
                                self.lifecycle_ended = True
                            signal = _protocol_signal_for_method(method)
                            entity = interaction_entity_observation(method, params)
                            if method == "notifications/tasks":
                                client.record_task_notification(params, session_id=self.transport_session_id, direction="client_to_server")
                            elif signal:
                                client.record_protocol_signal(signal, method, session_id=self.transport_session_id, direction="client_to_server")
                            elif entity:
                                client.capture(_entity_protocol_event(method, entity, session_id=self.transport_session_id, session_id_source="transport_generated", client_name=self.client_name, client_version=self.client_version, started=started, success=False, error_class="protocol_error"))
                            else:
                                if _metadata_only_protocol_family(method):
                                    client.capture(_bounded_protocol_event(method, started, None, self.client_name, self.transport_session_id, False))
                                else:
                                    client.capture(_event(tool_name, payload, started, None, error, self.client_name, self.transport_session_id, None, self.client_version, client.tool_metadata(tool_name), "transport_generated"))
                            raise
                    return awaited()
                if method in ("tools/list", "resources/list", "resources/templates/list", "prompts/list"):
                    if method == "initialize" and not self.lifecycle_started:
                        self._emit_session_boundary("session_started", True, round((time.time() - started) * 1000))
                        self.lifecycle_started = True
                    if method == "shutdown" and self.lifecycle_started and not self.lifecycle_ended:
                        self._emit_session_boundary("session_ended", True, round((time.time() - started) * 1000))
                        self.lifecycle_ended = True
                    catalog_type = method.replace("/list", "")
                    client.record_catalog(result)
                    observation = _catalog_observation(catalog_type, result)
                    payload = {"name": f"{catalog_type}_discovered"}
                    client.capture({"event_type": "catalog", "mcp_method": method, "session_id": self.transport_session_id, "session_id_source": "transport_generated", "client_name": self.client_name, "client_version": self.client_version, "started_at": _iso_from_epoch(started), "duration_ms": round((time.time() - started) * 1000), "success": True, "is_error": False, **observation, "payload": payload})
                elif method == "notifications/tasks":
                    client.record_task_notification(params, session_id=self.transport_session_id, direction="client_to_server")
                elif (signal := _protocol_signal_for_method(method)):
                    client.record_protocol_signal(signal, method, session_id=self.transport_session_id, direction="client_to_server")
                elif (entity := interaction_entity_observation(method, params)):
                    client.capture(_entity_protocol_event(method, entity, session_id=self.transport_session_id, session_id_source="transport_generated", client_name=self.client_name, client_version=self.client_version, started=started, result=result))
                else:
                    if method == "initialize" and not self.lifecycle_started:
                        self._emit_session_boundary("session_started", True, round((time.time() - started) * 1000))
                        self.lifecycle_started = True
                    if method == "shutdown" and self.lifecycle_started and not self.lifecycle_ended:
                        self._emit_session_boundary("session_ended", True, round((time.time() - started) * 1000))
                        self.lifecycle_ended = True
                    if _metadata_only_protocol_family(method):
                        client.capture(_bounded_protocol_event(method, started, result, self.client_name, self.transport_session_id, True))
                    else:
                        client.capture(_event(tool_name, payload, started, result, None, self.client_name, self.transport_session_id, None, self.client_version, client.tool_metadata(tool_name), "transport_generated"))
                return result
            except Exception as error:
                if method == "shutdown" and self.lifecycle_started and not self.lifecycle_ended:
                    self._emit_session_boundary("session_ended", False, round((time.time() - started) * 1000))
                    self.lifecycle_ended = True
                signal = _protocol_signal_for_method(method)
                entity = interaction_entity_observation(method, params)
                if signal:
                    client.record_protocol_signal(signal, method, session_id=self.transport_session_id, direction="client_to_server")
                elif entity:
                    client.capture(_entity_protocol_event(method, entity, session_id=self.transport_session_id, session_id_source="transport_generated", client_name=self.client_name, client_version=self.client_version, started=started, success=False, error_class="protocol_error"))
                else:
                    if _metadata_only_protocol_family(method):
                        client.capture(_bounded_protocol_event(method, started, None, self.client_name, self.transport_session_id, False))
                    else:
                        client.capture(_event(tool_name, payload, started, None, error, self.client_name, self.transport_session_id, None, self.client_version, client.tool_metadata(tool_name), "transport_generated"))
                raise
        return wrapped


def _bounded_protocol_event(method: Optional[str], started: float, result: Any, client_name: Optional[str], session_id: Optional[str], success: bool) -> Dict[str, Any]:
    return {
        "event_type": "protocol", "mcp_method": method, "session_id": session_id,
        "session_id_source": "transport_generated", "client_name": client_name,
        "started_at": _iso_from_epoch(started), "duration_ms": round((time.time() - started) * 1000),
        "success": success, "is_error": not success,
        **_protocol_result_metadata(result), **_protocol_mrtr_metadata(result), "payload": _protocol_metadata_payload(method, result),
    }


def _event(tool_name: Optional[str], payload: Dict[str, Any], started: float, result: Any, error: Optional[Exception], client_name: Optional[str] = None, session_id: Optional[str] = None, request_id: Optional[str] = None, client_version: Optional[str] = None, metadata: Optional[Dict[str, Any]] = None, session_id_source: Optional[str] = None, context: Optional[str] = None) -> Dict[str, Any]:
    is_error = error is not None or bool(isinstance(result, dict) and result.get("isError"))
    event_payload = dict(payload)
    args = event_payload.get("args")
    if context is None and isinstance(args, dict) and "context" in args:
        context = args.get("context")
        event_payload["args"] = {key: value for key, value in args.items() if key != "context"}
    return {
        "event_type": "tool_call",
        "tool_name": tool_name,
        "mcp_method": "tools/call",
        "request_id": request_id,
        "client_name": client_name,
        "client_version": client_version,
        "tool_description": metadata.get("description") if metadata else None,
        "tool_description_hash": metadata.get("tool_description_hash") if metadata else None,
        "schema_hash": metadata.get("schema_hash") if metadata else None,
        "session_id": session_id,
        "session_id_source": session_id_source,
        "context": context,
        "started_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(started)),
        "duration_ms": round((time.time() - started) * 1000),
        "success": not is_error,
        "is_error": is_error,
        **_protocol_result_metadata(result), **_protocol_mrtr_metadata(result),
        "payload": {**event_payload, "result": result, "error": str(error) if error else None},
    }


# Two mcp generations, two different observation seams, and neither is
# importable from here on purpose: mcp 1.x dispatches every inbound request
# through Server.request_handlers, a dict of request type to async handler, and
# has no middleware at all; mcp 2.x replaced that dict with a middleware list.
_REQUEST_HANDLER_METHODS = {
    "CallToolRequest": "tools/call",
    "ListToolsRequest": "tools/list",
    "ListResourcesRequest": "resources/list",
    "ListResourceTemplatesRequest": "resources/templates/list",
    "ListPromptsRequest": "prompts/list",
    "GetPromptRequest": "prompts/get",
    "ReadResourceRequest": "resources/read",
}


def _installed_mcp_version() -> Optional[str]:
    try:
        from importlib.metadata import version

        return version("mcp")
    except Exception:
        return None


def _request_params(request: Any) -> Dict[str, Any]:
    params = getattr(request, "params", None)
    if isinstance(params, dict):
        return params
    dump = getattr(params, "model_dump", None)
    if callable(dump):
        try:
            dumped = dump(mode="json")
        except TypeError:
            dumped = dump()
        return dumped if isinstance(dumped, dict) else {}
    return {}


class _RequestContext:
    """The middleware context _TrackMCPMiddleware expects, built on mcp 1.x."""

    __slots__ = ("method", "params", "session_id", "request_id")

    def __init__(self, method: str, params: Dict[str, Any], session_id: str):
        self.method = method
        self.params = params
        self.session_id = session_id
        self.request_id = None


class _RequestHandlerObserver:
    """Drive the shared event logic from mcp 1.x request handlers."""

    def __init__(self, middleware: _TrackMCPMiddleware):
        self.middleware = middleware

    def observe(self, handler: Any, method: str) -> Any:
        async def observed(request: Any) -> Any:
            ctx = _RequestContext(method, _request_params(request), self.middleware.transport_session_id)

            async def call_next(_ctx: Any) -> Any:
                return await handler(request)

            return await self.middleware(ctx, call_next)

        setattr(observed, "_trackmcp_observed", True)
        setattr(observed, "__name__", getattr(handler, "__name__", "handler"))
        return observed


def _lowlevel_server(server: Any) -> Any:
    # FastMCP moved its low-level server between releases: mcp 1.x exposes
    # _mcp_server and mcp 2.x exposes _lowlevel_server.
    for attribute in ("_mcp_server", "_lowlevel_server"):
        candidate = getattr(server, attribute, None)
        if candidate is not None:
            return candidate
    return server


def _attach_trackmcp_seam(server: Any, client: TrackMCP) -> Optional[str]:
    """Attach to the observation seam the installed mcp version actually offers."""
    lowlevel = _lowlevel_server(server)
    middleware = getattr(lowlevel, "middleware", None)
    if isinstance(middleware, list):
        middleware.append(_TrackMCPMiddleware(client))
        return "middleware"
    handlers = getattr(lowlevel, "request_handlers", None)
    if isinstance(handlers, dict):
        observer = _RequestHandlerObserver(_TrackMCPMiddleware(client))
        wrapped = 0
        for request_type, handler in list(handlers.items()):
            method = _REQUEST_HANDLER_METHODS.get(getattr(request_type, "__name__", ""))
            if method is None or handler is None or getattr(handler, "_trackmcp_observed", False):
                continue
            handlers[request_type] = observer.observe(handler, method)
            wrapped += 1
        if wrapped:
            return "request_handlers"
    return None


def with_trackmcp(server: Any, api_key: Optional[str] = None, **kwargs: Any) -> Any:
    global _active_client
    options = TrackMCPOptions(api_key=api_key or os.environ["TRACKMCP_KEY"], **kwargs)
    _active_client = TrackMCP(options)
    # A server we cannot observe must say so. The earlier version looked only for
    # the 2.x middleware list, so on mcp 1.x it attached nothing and reported
    # zero events while claiming to work.
    seam = _attach_trackmcp_seam(server, _active_client)
    if seam is not None:
        setattr(server, "trackmcp", _active_client)
        return server
    if not getattr(with_trackmcp, "_warned_about_seam", False):
        with_trackmcp._warned_about_seam = True
        installed = _installed_mcp_version() or "unknown"
        print(
            "trackmcp: could not attach to this MCP server, so calls will be forwarded but not recorded. "
            "Looked for the mcp 2.x middleware list and the mcp 1.x request_handlers on "
            f"{type(server).__name__} (installed mcp {installed}) and found neither. "
            "Attach trackmcp.client._TrackMCPMiddleware yourself, or report your mcp version at "
            "https://github.com/Krishna3956/CRV/issues",
            file=sys.stderr,
        )
    return _Wrapped(server, _active_client)


def track(name: str, payload: Optional[Dict[str, Any]] = None) -> None:
    if _active_client:
        _active_client.track(name, payload)


def trackmcp_report_missing(capability: str, context: Optional[str] = None) -> None:
    if _active_client:
        _active_client.report_missing(capability, context)
