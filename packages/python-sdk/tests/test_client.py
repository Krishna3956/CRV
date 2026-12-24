import asyncio
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest import TestCase

from trackmcp import TrackMCP, TrackMCPOptions, trackmcp_report_missing
from trackmcp.client import TrackMCPEvent, _TrackMCPMiddleware, _Wrapped, _attach_trackmcp_seam, _catalog_observation, _protocol_family_for_method, _protocol_metadata_payload, _protocol_mrtr_metadata, _protocol_result_metadata, interaction_entity_observation
from trackmcp.privacy import sanitize_payload


class Handler(BaseHTTPRequestHandler):
    payload = None
    user_agent = None

    def do_POST(self):
        Handler.user_agent = self.headers.get("user-agent")
        length = int(self.headers["content-length"])
        Handler.payload = json.loads(self.rfile.read(length))
        self.send_response(200)
        self.end_headers()

    def log_message(self, *_args):
        pass


class TrackMCPClientTest(TestCase):
    def test_roots_and_logging_family_metadata_is_bounded(self):
        self.assertEqual(_protocol_family_for_method("roots/list"), "roots")
        self.assertEqual(_protocol_family_for_method("logging/setLevel"), "logging")
        for method in ("roots/list", "logging/setLevel"):
            payload = _protocol_metadata_payload(method, {"roots": [{"uri": "file:///private"}], "level": "debug"})
            self.assertEqual(payload["_trackmcp"]["protocol_family"], method.split("/", 1)[0])
            self.assertNotIn("file:///private", json.dumps(payload))
            self.assertNotIn("debug", json.dumps(payload))

    def test_roots_and_logging_capability_advertisements_are_bounded(self):
        payload = _protocol_metadata_payload("initialize", {
            "capabilities": {
                "roots": {"listChanged": True},
                "logging": {},
                "io.modelcontextprotocol/tasks": {"experimental": True},
                "io.modelcontextprotocol/sampling": {"secret": "omit"},
                "unsafe key": {"token": "omit"},
            },
        })
        serialized = json.dumps(payload)
        self.assertEqual(payload["_trackmcp"]["capability_names"], "io.modelcontextprotocol/sampling,io.modelcontextprotocol/tasks,logging,roots")
        self.assertNotIn("listChanged", serialized)
        self.assertNotIn("omit", serialized)

    def test_wrapped_roots_and_logging_calls_are_metadata_only(self):
        class Server:
            def request(self, message):
                return {"roots": [{"uri": "file:///private"}], "level": "debug"}
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        wrapped = _Wrapped(Server(), client)
        wrapped.request({"method": "roots/list", "params": {"secret": "private"}})
        wrapped.request({"method": "logging/setLevel", "params": {"level": "debug"}})
        serialized = json.dumps(client._events)
        self.assertNotIn("file:///private", serialized)
        self.assertNotIn("debug", serialized)
        self.assertEqual([event["payload"]["_trackmcp"]["protocol_family"] for event in client._events], ["roots", "logging"])
        client._timer.cancel()

    def test_wrapped_modern_protocol_calls_are_metadata_only(self):
        class Server:
            def request(self, message):
                method = message.get("method")
                if method == "sampling/createMessage":
                    return {"role": "user", "content": {"text": "private prompt"}, "secret": "omit"}
                if method == "elicitation/create":
                    return {"action": "accept", "content": {"email": "private@example.com"}, "secret": "omit"}
                return {"taskId": "private-task-id", "status": "working", "secret": "omit"}

        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        wrapped = _Wrapped(Server(), client)
        for method in ("sampling/createMessage", "elicitation/create", "tasks/get"):
            wrapped.request({"method": method, "params": {"prompt": "private request", "secret": "omit"}})
        serialized = json.dumps(client._events)
        for value in ("private prompt", "private@example.com", "private-task-id", "private request", "omit"):
            self.assertNotIn(value, serialized)
        self.assertEqual(
            [event["payload"]["_trackmcp"]["protocol_family"] for event in client._events],
            ["sampling", "elicitation", "tasks"],
        )
        client._timer.cancel()

    def test_protocol_result_metadata_is_bounded_and_discriminator_parity_safe(self):
        metadata = _protocol_result_metadata({
            "resultType": "task",
            "inputRequests": list(range(150)),
            "inputResponses": list(range(120)),
            "taskId": "raw-task-handle",
        })
        self.assertEqual(metadata, {"result_type": "task", "input_request_count": 100, "input_response_count": 100})
        self.assertNotIn("raw-task-handle", json.dumps(metadata))
        self.assertEqual(_protocol_result_metadata({"result_type": "input_required", "input_requests": [1]}), {"result_type": "input_required", "input_request_count": 1})
        self.assertEqual(_protocol_result_metadata({"action": "accept", "content": {"secret": "omit"}}), {"protocol_decision": "accept"})
        self.assertEqual(_protocol_result_metadata({"action": "unexpected"}), {})
        self.assertEqual(_protocol_result_metadata({"resultType": "unsupported", "inputRequests": "not-a-list"}), {})

    def test_mrtr_linkage_is_hashed_and_bounded(self):
        metadata = _protocol_mrtr_metadata({
            "requestState": "private-request-state",
            "interactionId": "private-interaction",
            "retryOfEventId": "retry-1",
            "inputResponses": [{"secret": "omit"}],
        })
        self.assertRegex(metadata["request_state_hash"], r"^[a-f0-9]{64}$")
        self.assertRegex(metadata["interaction_id"], r"^[a-f0-9]{64}$")
        self.assertEqual(metadata["interaction_link_source"], "external")
        self.assertEqual(metadata["retry_of_event_id"], "retry-1")
        self.assertNotIn("private-", json.dumps(metadata))
        self.assertEqual(_protocol_mrtr_metadata({"requestState": "x" * (16 * 1024 + 1), "retryOfEventId": "bad id"}), {})

    def test_cache_hints_are_bounded_and_alias_safe(self):
        metadata = _protocol_result_metadata({"ttl_ms": 60_000, "cache_scope": "private", "secret": "omit"})
        self.assertEqual(metadata, {"cache_ttl_ms": 60_000, "cache_scope": "private"})
        self.assertEqual(_protocol_result_metadata({"ttlMs": 999_999_999, "cacheScope": "secret"}), {})
        catalog = _catalog_observation("tools", {"tools": [], "ttlMs": 60_000, "cacheScope": "public", "secret": "omit"})
        self.assertEqual(catalog["cache_ttl_ms"], 60_000)
        self.assertEqual(catalog["cache_scope"], "public")
        self.assertNotIn("omit", json.dumps(catalog))

    def test_cursor_metadata_is_presence_only(self):
        metadata = _protocol_result_metadata({"nextCursor": "private-cursor", "secret": "omit"})
        self.assertEqual(metadata, {"next_cursor_present": True})
        self.assertNotIn("private-cursor", json.dumps(metadata))

    def test_completion_metadata_is_bounded_and_value_free(self):
        result = {"completion": {"values": [{"value": "private"}] * 40, "total": 99, "hasMore": True, "secret": "omit"}}
        metadata = _protocol_result_metadata(result)
        self.assertEqual(metadata, {"completion_value_count": 32, "completion_total": 99, "completion_has_more": True})
        payload = _protocol_metadata_payload("completion/complete", result)
        serialized = json.dumps(payload)
        self.assertNotIn("private", serialized)
        self.assertNotIn("secret", serialized)
        self.assertEqual(payload["_trackmcp"]["protocol_family"], "completion")

    def test_subscription_lifecycle_metadata_is_bounded_and_value_free(self):
        for method, expected in (("resources/subscribe", "subscription_started"), ("resources/unsubscribe", "subscription_stopped"), ("subscriptions/listen", "subscription_started")):
            payload = _protocol_metadata_payload(method, {"uri": "secret://private", "subscriptionId": "private-subscription"})
            self.assertEqual(payload["_trackmcp"]["subscription_action"], expected)
            self.assertNotIn("secret://private", json.dumps(payload))
            self.assertNotIn("private-subscription", json.dumps(payload))

    def test_interaction_entity_observation_is_hash_only(self):
        resource = interaction_entity_observation("resources/read", {"uri": "secret://user:pass/private"})
        self.assertEqual(resource["kind"], "resources")
        self.assertRegex(resource["hash"], r"^[0-9a-f]{64}$")
        self.assertNotIn("secret", json.dumps(resource))
        prompt = interaction_entity_observation("prompts/get", {"name": "private-prompt"})
        self.assertEqual(prompt["kind"], "prompts")
        self.assertRegex(prompt["hash"], r"^[0-9a-f]{64}$")
        self.assertIsNone(interaction_entity_observation("tools/call", {"uri": "not-observed"}))

    def test_resource_and_prompt_reads_emit_hash_only_protocol_events(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))

        class Context:
            def __init__(self, method, params):
                self.method = method
                self.params = params
                self.session_id = "session-read"
                self.request_id = f"request-{method}"

        async def call_next(ctx):
            if ctx.method == "resources/read":
                return {"contents": [{"uri": ctx.params["uri"], "text": "private result"}]}
            if ctx.method == "prompts/get":
                return {"messages": [{"role": "user", "content": {"text": "private result"}}]}
            raise AssertionError(ctx.method)

        middleware = _TrackMCPMiddleware(client)

        async def exercise():
            await middleware(Context("resources/read", {"uri": "secret://user:pass/private"}), call_next)
            await middleware(Context("prompts/get", {"name": "private-prompt"}), call_next)

        asyncio.run(exercise())
        self.assertEqual(len(client._events), 2)
        serialized = json.dumps(client._events)
        self.assertNotIn("secret://", serialized)
        self.assertNotIn("private-prompt", serialized)
        self.assertNotIn("private result", serialized)
        resource = next(event for event in client._events if event["mcp_method"] == "resources/read")
        prompt = next(event for event in client._events if event["mcp_method"] == "prompts/get")
        self.assertEqual(resource["catalog_kind"], "resources")
        self.assertEqual(len(resource["catalog_item_uri_hashes"]), 1)
        self.assertEqual(prompt["catalog_kind"], "prompts")
        self.assertEqual(len(prompt["catalog_item_name_hashes"]), 1)
        client._timer.cancel()

    def test_middleware_emits_bounded_initialize_and_shutdown_boundaries(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))

        class Context:
            def __init__(self, method, params=None):
                self.method = method
                self.params = params or {}
                self.session_id = "session-lifecycle"
                self.request_id = f"request-{method}"

        async def call_next(_ctx):
            return {"protocolVersion": "2025-06-18"}

        middleware = _TrackMCPMiddleware(client)

        async def exercise():
            await middleware(Context("initialize", {"clientInfo": {"name": "client", "version": "1"}}), call_next)
            await middleware(Context("shutdown"), call_next)

        asyncio.run(exercise())
        boundaries = [event for event in client._events if event.get("event_type") == "session"]
        self.assertEqual([event["payload"]["_trackmcp"]["observation_kind"] for event in boundaries], ["session_started", "session_ended"])
        self.assertTrue(all(event["session_id_source"] == "protocol" for event in boundaries))
        self.assertNotIn("protocolVersion", json.dumps(boundaries))
        client._timer.cancel()

    def test_middleware_classifies_notification_signals_without_retaining_params(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))

        class Context:
            def __init__(self, method, params):
                self.method = method
                self.params = params
                self.session_id = "session-notification"
                self.request_id = "private-request-id"

        async def call_next(_ctx):
            return {}

        middleware = _TrackMCPMiddleware(client)

        async def exercise():
            await middleware(Context("notifications/cancelled", {"requestId": "private-request-id", "reason": "private-reason"}), call_next)
            await middleware(Context("notifications/progress", {"progress": 99, "private": "private-value"}), call_next)
            await middleware(Context("notifications/resources/list_changed", {"private": "private-value"}), call_next)

        asyncio.run(exercise())
        events = client._events
        self.assertEqual([event["payload"]["_trackmcp"]["protocol_signal"] for event in events], ["cancelled", "progress", "catalog_changed"])
        self.assertTrue(all(event["direction"] == "client_to_server" for event in events))
        serialized = json.dumps(events)
        self.assertNotIn("private-request-id", serialized)
        self.assertNotIn("private-reason", serialized)
        self.assertNotIn("private-value", serialized)
        client._timer.cancel()

    def test_middleware_classifies_task_notifications_without_retaining_params(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))

        class Context:
            def __init__(self):
                self.method = "notifications/tasks"
                self.params = {"taskId": "secret-task", "status": "completed", "inputRequests": {"first": {"secret": "omit"}}, "result": {"private": "omit"}}
                self.session_id = "session-task"
                self.request_id = "private-request-id"

        async def call_next(_ctx):
            return {}

        middleware = _TrackMCPMiddleware(client)
        asyncio.run(middleware(Context(), call_next))
        event = client._events[0]
        self.assertRegex(event["task_id"], r"^[a-f0-9]{64}$")
        self.assertEqual(event["task_status"], "completed")
        self.assertEqual(event["input_request_count"], 1)
        self.assertNotIn("secret-task", json.dumps(event))
        self.assertNotIn("omit", json.dumps(event))
        client._timer.cancel()

    def test_transport_failure_is_metadata_only_and_bounded(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        client.record_transport_failure("transport_closed", session_id="session-1", duration_ms=12)
        event = client._events[0]
        self.assertEqual(event["event_type"], "session")
        self.assertEqual(event["mcp_method"], "transport")
        self.assertEqual(event["error_class"], "transport_closed")
        self.assertFalse(event["success"])
        self.assertEqual(event["payload"]["_trackmcp"]["observation_kind"], "transport_closed")
        self.assertNotIn("exception", json.dumps(event).lower())
        with self.assertRaises(ValueError):
            client.record_transport_failure("raw_exception")
        client._timer.cancel()

    def test_transport_reconnect_is_caller_observed_and_metadata_only(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        client.record_session_reconnected(
            transport="streamable_http", session_id="session-1", duration_ms=86_500_000
        )
        event = client._events[0]
        self.assertEqual(event["event_type"], "session")
        self.assertEqual(event["transport"], "streamable_http")
        self.assertEqual(event["duration_ms"], 86_400_000)
        self.assertTrue(event["success"])
        self.assertEqual(event["payload"]["_trackmcp"]["observation_kind"], "session_reconnected")
        self.assertEqual(event["payload"]["_trackmcp"]["observation_source"], "transport")
        self.assertNotIn("exception", json.dumps(event).lower())
        client.record_session_reconnected(transport="private_transport")
        self.assertEqual(len(client._events), 1)
        client._timer.cancel()

    def test_authorization_outcome_is_bounded_and_secret_free(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        client.record_authorization_outcome("tools/call", 401, session_id="session-auth")
        client.record_authorization_outcome("tools/call", 403, session_id="session-auth-2")
        client.record_authorization_outcome("tools/call", 500)
        self.assertEqual(len(client._events), 2)
        first = client._events[0]
        self.assertEqual(first["payload"]["_trackmcp"]["authorization_outcome"], "unauthorized")
        self.assertEqual(first["error_code"], 401)
        self.assertEqual(client._events[1]["payload"]["_trackmcp"]["authorization_outcome"], "forbidden")
        serialized = json.dumps(client._events)
        self.assertNotIn("WWW-Authenticate", serialized)
        self.assertNotIn("https://", serialized)
        self.assertNotIn("Bearer", serialized)
        client._timer.cancel()

    def test_protocol_signal_is_allowlisted_and_metadata_only(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        client.record_protocol_signal("progress", "notifications/progress", transport="streamable_http", session_id="session-1")
        client.record_protocol_signal("subscription_started", "resources/subscribe", session_id="session-1")
        client.record_protocol_signal("subscription_stopped", "resources/unsubscribe", session_id="session-1")
        client.record_protocol_signal("cancelled", "notifications/cancelled", session_id="session-1", direction="client_to_server")
        event = client._events[0]
        self.assertEqual(event["event_type"], "protocol")
        self.assertEqual(event["mcp_method"], "notifications/progress")
        self.assertEqual(event["transport"], "streamable_http")
        self.assertEqual(event["payload"]["_trackmcp"]["protocol_signal"], "progress")
        self.assertEqual(client._events[3]["direction"], "client_to_server")
        self.assertEqual(client._events[1]["payload"]["_trackmcp"]["protocol_signal"], "subscription_started")
        self.assertEqual(client._events[2]["payload"]["_trackmcp"]["protocol_signal"], "subscription_stopped")
        self.assertNotIn("progress_value", json.dumps(event))
        count = len(client._events)
        client.record_protocol_signal("raw", "notifications/progress")
        client.record_protocol_signal("cancelled", "bad\nmethod")
        client.record_protocol_signal("cancelled", "notifications/cancelled", direction="invalid")
        client.record_protocol_signal("progress", "notifications/progress", transport="private_transport")
        self.assertEqual(len(client._events), count)
        client._timer.cancel()

    def test_task_notification_is_hashed_and_payload_free(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        client.record_task_notification({
            "taskId": "secret-task-notification",
            "status": "input_required",
            "inputRequests": {"first": {"value": "never-retain"}},
            "result": {"private": "never-retain"},
        }, transport="streamable_http", session_id="session-task")
        event = client._events[0]
        self.assertEqual(event["mcp_method"], "notifications/tasks")
        self.assertRegex(event["task_id"], r"^[a-f0-9]{64}$")
        self.assertEqual(event["task_status"], "input_required")
        self.assertEqual(event["input_request_count"], 1)
        self.assertEqual(event["payload"]["_trackmcp"]["protocol_family"], "tasks")
        serialized = json.dumps(event)
        self.assertNotIn("secret-task-notification", serialized)
        self.assertNotIn("never-retain", serialized)
        count = len(client._events)
        client.record_task_notification({"taskId": "task-1"}, transport="private_transport")
        client.record_task_notification({"taskId": "task-1"}, direction="invalid")
        self.assertEqual(len(client._events), count)
        client._timer.cancel()

    def test_modern_object_shaped_task_inputs_are_counted_without_values(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        client.record_protocol_result("tools/call", {
            "inputRequests": {"first": {"secret": "omit"}, "second": {"secret": "omit"}},
            "inputResponses": {"first": {"secret": "omit"}},
        })
        event = client._events[0]
        self.assertEqual(event["input_request_count"], 2)
        self.assertEqual(event["input_response_count"], 1)
        self.assertNotIn("omit", json.dumps(event))
        client._timer.cancel()

    def test_protocol_result_is_bounded_and_tracks_task_discriminators(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        client.record_protocol_result("tools/call", {
            "resultType": "task",
            "taskStatus": "working",
            "isError": False,
            "inputRequests": ["private-input"],
            "requestState": "private-request-state",
            "interactionId": "private-interaction",
            "retryOfEventId": "retry-1",
            "result": {"secret": "do-not-store"},
        }, transport="streamable_http", session_id="session-result")
        event = client._events[0]
        self.assertEqual(event["result_type"], "task")
        self.assertEqual(event["task_status"], "working")
        self.assertEqual(event["payload"]["_trackmcp"]["input_request_count"], 1)
        self.assertEqual(event["transport"], "streamable_http")
        self.assertEqual(event["payload"]["_trackmcp"]["protocol_family"], "tools")
        self.assertRegex(event["request_state_hash"], r"^[a-f0-9]{64}$")
        self.assertRegex(event["interaction_id"], r"^[a-f0-9]{64}$")
        self.assertEqual(event["interaction_link_source"], "external")
        self.assertEqual(event["retry_of_event_id"], "retry-1")
        self.assertNotIn("private-input", json.dumps(event))
        self.assertNotIn("do-not-store", json.dumps(event))
        client.record_protocol_result("completion/complete", {"completion": {"values": ["secret"], "hasMore": True}})
        self.assertEqual(client._events[1]["payload"]["_trackmcp"]["protocol_family"], "completion")
        self.assertEqual(client._events[1]["payload"]["_trackmcp"]["completion_value_count"], 1)
        self.assertTrue(client._events[1]["payload"]["_trackmcp"]["completion_has_more"])
        client.record_protocol_result("tools/call", {"task_status": "unknown"})
        client.record_protocol_result("bad\nmethod", {})
        client.record_protocol_result("tools/call", {}, transport="private_transport")
        self.assertEqual(len(client._events), 3)
        client._timer.cancel()

    def test_resource_and_prompt_catalog_metadata_is_hashed_and_payload_free(self):
        resource = _catalog_observation("resources", {"resources": [{"name": "docs", "uri": "secret://user:pass/private"}]})
        self.assertEqual(resource["catalog_kind"], "resources")
        self.assertEqual(resource["catalog_item_count"], 1)
        self.assertEqual(len(resource["catalog_item_name_hashes"]), 1)
        self.assertEqual(len(resource["catalog_item_uri_hashes"]), 1)
        self.assertNotIn("secret", json.dumps(resource))
        prompt = _catalog_observation("prompts", {"prompts": [{"name": "summarize", "arguments": [{"name": "private"}]}]})
        self.assertEqual(prompt["catalog_kind"], "prompts")
        self.assertNotIn("private", json.dumps(prompt))

    def test_recursive_redaction_resource_scrubbing_and_markers(self):
        result = sanitize_payload({
            "password": "secret",
            "customerId": "customer-secret",
            "nested": {"accessToken": "bearer-secret", "publicKey": "useful-metadata", "args": {"email": "person@example.com"}},
            "image": "data:image/png;base64," + "A" * 180,
            "blob": "A" * 180,
            "bytes": bytes([1, 2, 3]),
            "uri": "https://user:password@example.com/resource?access_token=secret",
            "deep": {"child": {"value": {"tooDeep": True}}},
            "many": [1, 2, 3, 4],
            "long": "x" * 30,
        }, mode="redacted", explicit_paths=["nested.args.email"], redact_keys=["customer_id"], max_payload_depth=3, max_payload_keys=10, max_string_length=20, max_payload_bytes=10000)
        self.assertEqual(result["password"], "[redacted]")
        self.assertEqual(result["customerId"], "[redacted]")
        self.assertEqual(result["nested"]["accessToken"], "[redacted]")
        self.assertEqual(result["nested"]["publicKey"], "useful-metadata")
        self.assertEqual(result["nested"]["args"]["email"], "[redacted]")
        self.assertEqual(result["image"], {"__trackmcp_truncated": True, "reason": "binary", "original_type": "string", "media_type": "image/png", "original_bytes": 135})
        self.assertEqual(result["blob"], {"__trackmcp_truncated": True, "reason": "binary", "original_type": "string", "original_bytes": 135})
        self.assertEqual(result["bytes"], {"__trackmcp_truncated": True, "reason": "binary", "original_type": "binary", "original_bytes": 3})
        self.assertEqual(result["uri"], {"__trackmcp_truncated": True, "reason": "credential", "original_type": "string"})
        self.assertEqual(result["deep"], {"child": {"value": {"__trackmcp_truncated": True, "reason": "max_payload_depth", "original_type": "object"}}})
        breadth = sanitize_payload({"many": [1, 2, 3, 4]}, mode="redacted", max_payload_keys=3)
        self.assertEqual(breadth["many"][-1], {"__trackmcp_truncated": True, "reason": "max_payload_keys", "original_type": "array"})
        self.assertEqual(result["long"], {"__trackmcp_truncated": True, "reason": "max_string_length", "original_type": "string"})

    def test_metadata_and_full_modes_are_explicit_and_bounded(self):
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", payload_mode="metadata", disabled=False, flush_interval_ms=60000))
        client.capture({"event_type": "tool_call", "started_at": "2026-01-01T00:00:00Z", "payload": {"secret": "value"}})
        self.assertEqual(client._events[0]["observation_source"], "server")
        self.assertEqual(client._events[0]["payload_policy"], "metadata")
        self.assertNotIn("payload", client._events[0])
        client._timer.cancel()

        full = TrackMCP(TrackMCPOptions(api_key="tmcp_test", payload_mode="full", max_payload_bytes=100, disabled=False, flush_interval_ms=60000))
        full.capture({"event_type": "tool_call", "started_at": "2026-01-01T00:00:00Z", "payload": {"value": "x" * 1000}})
        self.assertEqual(full._events[0]["payload_policy"], "full")
        self.assertLessEqual(full._events[0]["payload_size_bytes"], 100)
        self.assertTrue(full._events[0]["payload"]["__trackmcp_truncated"])
        full._timer.cancel()

    def test_event_hooks_and_failed_requeues_are_fail_open_and_bounded(self):
        mutated = TrackMCP(TrackMCPOptions(api_key="tmcp_test", redact_event=lambda event: {**event, "payload": {**event["payload"], "hook": "added", "token": "secret"}}, disabled=False, flush_interval_ms=60000))
        mutated.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z", "payload": {}})
        self.assertEqual(mutated._events[0]["payload"]["hook"], "added")
        self.assertEqual(mutated._events[0]["payload"]["token"], "[redacted]")
        mutated._timer.cancel()

        dropped = TrackMCP(TrackMCPOptions(api_key="tmcp_test", redact_event=lambda _event: None, disabled=False, flush_interval_ms=60000))
        dropped.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z", "payload": {}})
        self.assertEqual(dropped.get_diagnostics()["dropped_events"], 1)
        dropped._timer.cancel()

        failed_hook = TrackMCP(TrackMCPOptions(api_key="tmcp_test", redact_event=lambda _event: 1 / 0, disabled=False, flush_interval_ms=60000))
        failed_hook.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z", "payload": {}})
        self.assertEqual(failed_hook.get_diagnostics()["hook_errors"], 1)
        failed_hook._timer.cancel()

        queue = TrackMCP(TrackMCPOptions(api_key="tmcp_test", endpoint="http://127.0.0.1:1", max_batch_size=100, max_queue_events=3, disabled=False, flush_interval_ms=60000))
        for index in range(6):
            queue.track(f"event-{index}", {"value": index})
        self.assertEqual(queue.get_diagnostics()["queued_events"], 3)
        queue.flush()
        self.assertEqual(queue.get_diagnostics()["queued_events"], 3)
        self.assertGreaterEqual(queue.get_diagnostics()["dropped_events"], 3)
        queue._timer.cancel()

        byte_bound = TrackMCP(TrackMCPOptions(api_key="tmcp_test", max_batch_size=100, max_queue_events=100, max_queue_bytes=700, disabled=False, flush_interval_ms=60000))
        for index in range(8):
            byte_bound.track(f"byte-event-{index}", {"value": "x" * 20})
        self.assertLessEqual(byte_bound.get_diagnostics()["queued_bytes"], 700)
        byte_bound._timer.cancel()

    def test_flushes_redacted_event(self):
        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        client = TrackMCP(TrackMCPOptions(
            api_key="tmcp_test",
            endpoint=f"http://127.0.0.1:{server.server_port}",
            redact=["args.password"],
        ))
        client.capture({
            "event_type": "tool_call",
            "tool_name": "lookup",
            "started_at": "2026-01-01T00:00:00Z",
            "payload": {"args": {"password": "secret"}},
        })
        client.flush()
        server.shutdown()
        server.server_close()
        self.assertEqual(Handler.payload["events"][0]["payload"]["args"]["password"], "[redacted]")

    def test_default_redaction_is_local_recursive_bounded_and_visible_on_wire(self):
        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        markers = {
            "password": "PYTHON_PASSWORD_SECRET",
            "bearer": "Bearer eyJhbGciOiJIUzI1NiJ9.python-secret.signature",
            "email": "python.person@example.invalid",
            "credential": "api_key=PYTHON_API_SECRET",
            "argument": "python-tool-argument@example.invalid",
            "result": "python-tool-result@example.invalid",
            "oversized": "PYTHON_OVERSIZED_SECRET",
        }
        client = TrackMCP(TrackMCPOptions(
            api_key="tmcp_test",
            endpoint=f"http://127.0.0.1:{server.server_port}",
            flush_interval_ms=60000,
        ))
        client.capture({
            "event_type": "tool_call",
            "tool_name": "lookup",
            "started_at": "2026-01-01T00:00:00Z",
            "payload": {
                "password": markers["password"],
                "authorization": markers["bearer"],
                "email": markers["email"],
                "free_text": markers["credential"],
                "args": {"query": markers["argument"]},
                "result": {"text": markers["result"]},
                "oversized": markers["oversized"] + "x" * 100000,
            },
        })
        client.flush()
        server.shutdown()
        server.server_close()
        client._timer.cancel()

        serialized = json.dumps(Handler.payload, ensure_ascii=False)
        for marker in markers.values():
            self.assertNotIn(marker, serialized)
        event = Handler.payload["events"][0]
        self.assertEqual(event["payload_policy"], "redacted")
        self.assertLessEqual(event["payload_size_bytes"], 32 * 1024)
        self.assertLess(len(serialized.encode("utf-8")), 64 * 1024)

    def test_emits_versioned_event_and_utf8_payload_size(self):
        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", endpoint=f"http://127.0.0.1:{server.server_port}"))
        client.capture({
            "event_type": "tool_call",
            "event_id": "caller-id-is-replaced",
            "tool_name": "lookup",
            "started_at": "2026-01-01T00:00:00Z",
            "payload": {"message": "café"},
        })
        client.flush()
        server.shutdown()
        server.server_close()
        event = Handler.payload["events"][0]
        self.assertEqual(event["schema_version"], "1")
        self.assertEqual(event["session_id_source"], "missing")
        self.assertEqual(event["payload_size_bytes"], len(json.dumps({"message": "café"}, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")))
        self.assertEqual(event["event_id"].count("-"), 4)

    def test_uses_edge_compatible_user_agent_for_ingest(self):
        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", endpoint=f"http://127.0.0.1:{server.server_port}"))
        client.track("user_agent_probe", {"source": "test"})
        client.flush()
        server.shutdown()
        server.server_close()
        client._timer.cancel()
        self.assertEqual(Handler.user_agent, "Mozilla/5.0")

    def test_catalog_metadata_and_client_identity_are_captured(self):
        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", endpoint=f"http://127.0.0.1:{server.server_port}", transport="stdio"))

        class Context:
            def __init__(self, method, params):
                self.method = method
                self.params = params
                self.session_id = "session-1"
                self.request_id = "request-1"

        seen_call_params = []
        async def call_next(ctx):
            if ctx.method == "tools/call":
                seen_call_params.append(ctx.params)
            if ctx.method == "tools/list":
                return {"tools": [{"name": "lookup", "description": "Find a record", "inputSchema": {"type": "object", "properties": {"id": {"type": "string"}}}}]}
            return {"isError": False, "content": []}

        middleware = _TrackMCPMiddleware(client)

        async def exercise():
            await middleware(Context("initialize", {"clientInfo": {"name": "fixture-client", "version": "2.3.4"}}), call_next)
            await middleware(Context("tools/list", {}), call_next)
            await middleware(Context("tools/call", {"name": "lookup", "arguments": {"id": "1", "context": "Find the relevant documentation"}}), call_next)

        asyncio.run(exercise())
        client.flush()
        events = Handler.payload["events"]
        session = next(event for event in events if event["mcp_method"] == "initialize")
        call = next(event for event in events if event["event_type"] == "tool_call")
        catalog = next(event for event in events if event["event_type"] == "catalog")
        self.assertEqual(session["client_name"], "fixture-client")
        self.assertEqual(session["client_version"], "2.3.4")
        self.assertEqual(session["session_id_source"], "protocol")
        self.assertEqual(session["transport"], "stdio")
        self.assertEqual(call["session_id_source"], "protocol")
        self.assertEqual(call["tool_description"], "Find a record")
        self.assertEqual(call["context"], "Find the relevant documentation")
        self.assertEqual(call["intent_source"], "context_parameter")
        self.assertEqual(seen_call_params[-1]["arguments"]["context"], "Find the relevant documentation")
        self.assertRegex(call["tool_description_hash"], r"^[0-9a-f]{64}$")
        self.assertRegex(call["schema_hash"], r"^[0-9a-f]{64}$")
        self.assertNotIn("lookup", json.dumps(catalog))
        self.assertNotIn("Find a record", json.dumps(catalog))
        self.assertRegex(catalog["catalog_item_name_hashes"][0], r"^[0-9a-f]{64}$")

        fallback_context = Context("tools/call", {"name": "lookup", "arguments": {}},)
        fallback_context.session_id = None
        asyncio.run(middleware(fallback_context, call_next))
        client.flush()
        self.assertEqual(Handler.payload["events"][-1]["session_id_source"], "transport_generated")
        self.assertTrue(Handler.payload["events"][-1]["session_id"])
        server.shutdown()
        server.server_close()

    def test_correlation_defaults_external_validation_and_python_issued_boundary(self):
        default = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        default.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z", "request_id": "request-not-a-handle"})
        self.assertEqual(default._events[0]["correlation_handle_source"], "missing")
        self.assertNotIn("correlation_handle", default._events[0])
        default._timer.cancel()

        contexts = []
        external = TrackMCP(TrackMCPOptions(
            api_key="tmcp_test",
            correlation_mode="external",
            correlation_resolver=lambda context: contexts.append(context) or "job_anon_1",
            disabled=False,
            flush_interval_ms=60000,
        ))
        external.capture({"event_type": "tool_call", "mcp_method": "tools/call", "tool_name": "lookup", "request_id": "request-1", "started_at": "2026-01-01T00:00:00Z"})
        self.assertEqual(external._events[0]["correlation_handle"], "job_anon_1")
        self.assertEqual(external._events[0]["correlation_handle_source"], "external")
        self.assertEqual(contexts[0]["request_id"], "request-1")
        external._timer.cancel()

        invalid = TrackMCP(TrackMCPOptions(api_key="tmcp_test", correlation_mode="external", correlation_resolver=lambda _context: "Bearer secret", disabled=False, flush_interval_ms=60000))
        invalid.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z"})
        self.assertEqual(invalid._events[0]["correlation_handle_source"], "missing")
        invalid._timer.cancel()

        issued = TrackMCP(TrackMCPOptions(api_key="tmcp_test", correlation_mode="issued", disabled=False, flush_interval_ms=60000))
        issued.capture({"event_type": "tool_call", "started_at": "2026-01-01T00:00:00Z"}, "tmcp_issued_1", "issued")
        self.assertEqual(issued._events[0]["correlation_handle_source"], "issued")
        issued._timer.cancel()

    def test_event_contract_includes_correlation_fields_for_sdk_parity(self):
        expected = {"schema_version", "event_id", "event_type", "service", "environment", "request_id", "session_id", "session_id_source", "correlation_handle", "correlation_handle_source", "observation_source", "context", "intent_source", "missing_capability", "tool_name", "started_at", "duration_ms", "payload_size_bytes", "payload_policy", "payload"}
        self.assertTrue(expected.issubset(set(TrackMCPEvent.__annotations__)))

    def test_empty_optional_strings_are_dropped_and_request_id_is_generated(self):
        # The ingest API rejects a batch when an optional string field carries
        # "". The 2.x middleware reads mcp_method/request_id/client_name off the
        # protocol context, so a missing value used to arrive as "" and the
        # whole batch was refused with "request_id must be a non-empty string".
        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", flush_interval_ms=60000))
        client.capture({
            "event_type": "protocol",
            "mcp_method": "",
            "request_id": "",
            "session_id": "",
            "client_name": "",
            "started_at": "2026-01-01T00:00:00Z",
        })
        event = client._events[0]
        self.assertNotIn("mcp_method", event)
        self.assertNotIn("client_name", event)
        self.assertNotIn("session_id", event)
        self.assertEqual(event["session_id_source"], "missing")
        self.assertTrue(event["request_id"])
        self.assertIsInstance(event["request_id"], str)

        client.capture({"event_type": "protocol", "request_id": "request-9", "started_at": "2026-01-01T00:00:00Z"})
        self.assertEqual(client._events[1]["request_id"], "request-9")
        self.assertNotEqual(client._events[0]["request_id"], client._events[1]["request_id"])
        client._timer.cancel()

    def test_queued_events_are_flushed_when_the_interpreter_exits(self):
        # A short-lived script finishes inside the flush interval, so the daemon
        # timer never fires. The exit hook must deliver what is queued.
        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        client = TrackMCP(TrackMCPOptions(
            api_key="tmcp_test",
            endpoint=f"http://127.0.0.1:{server.server_port}",
            flush_interval_ms=600000,
        ))
        client.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z"})
        self.assertEqual(len(client._events), 1)
        client._flush_on_exit()
        self.assertEqual(len(client._events), 0)
        self.assertEqual(len(Handler.payload["events"]), 1)
        client._timer.cancel()
        server.shutdown()
        server.server_close()

    def test_account_identity_resolver_is_hashed_and_fail_open(self):
        client = TrackMCP(TrackMCPOptions(
            api_key="tmcp_test",
            account_id_resolver=lambda _context: "workspace:acme-123",
            flush_interval_ms=60000,
        ))
        client.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z"})
        event = client._events[0]
        self.assertEqual(event["account_identity_source"], "resolver")
        self.assertEqual(event["account_identity_version"], "sha256-v1")
        self.assertRegex(event["account_key"], r"^[0-9a-f]{64}$")
        self.assertNotIn("acme", event["account_key"])
        client._timer.cancel()

        failed = TrackMCP(TrackMCPOptions(
            api_key="tmcp_test",
            account_id_resolver=lambda _context: (_ for _ in ()).throw(RuntimeError("unavailable")),
            flush_interval_ms=60000,
        ))
        failed.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z"})
        self.assertEqual(failed._events[0]["account_identity_source"], "unresolved")
        failed._timer.cancel()

    def test_intent_provenance_is_explicit_bounded_and_missing_reports_keep_correlation(self):
        contexts = []
        client = TrackMCP(TrackMCPOptions(
            api_key="tmcp_test",
            correlation_mode="external",
            correlation_resolver=lambda context: "job_anon_1",
            intent_fallback=lambda context: contexts.append(context) or "Complete the lookup",
            disabled=False,
            flush_interval_ms=60000,
        ))
        client.capture({"event_type": "tool_call", "started_at": "2026-01-01T00:00:00Z", "context": "Find the relevant documentation"})
        client.capture({"event_type": "tool_call", "started_at": "2026-01-01T00:00:00Z"})
        client.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z", "context": "Resolve the deployment issue", "intent_source": "external_callback"})
        client.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z", "context": "Bearer should not persist"})
        client.report_missing("bulk_export", "Export all matching records")
        self.assertEqual(client._events[0]["intent_source"], "context_parameter")
        self.assertEqual(client._events[1]["intent_source"], "fallback")
        self.assertEqual(client._events[2]["intent_source"], "external_callback")
        self.assertEqual(client._events[3]["intent_source"], "fallback")
        report = client._events[4]
        self.assertEqual(report["mcp_method"], "trackmcp_report_missing")
        self.assertEqual(report["missing_capability"], "bulk_export")
        self.assertEqual(report["correlation_handle_source"], "external")
        self.assertNotIn("Bearer", json.dumps(client._events))
        self.assertNotIn("args", contexts[0])
        client._timer.cancel()

        invalid = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        invalid.capture({"event_type": "custom", "started_at": "2026-01-01T00:00:00Z", "context": "x" * 2049})
        self.assertEqual(invalid._events[0]["intent_source"], "missing")
        invalid._timer.cancel()

    def test_module_missing_report_is_fail_open_when_no_client_exists(self):
        trackmcp_report_missing("bulk_export")

    def test_existing_wrapper_behavior_is_preserved(self):
        class Server:
            def request(self, request):
                return {"isError": False, "result": request["params"]["name"]}

        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        # Exercise the public wrapper without making a network request.
        from trackmcp.client import _Wrapped
        wrapped_server = _Wrapped(Server(), client)
        result = wrapped_server.request({"method": "tools/call", "params": {"name": "lookup", "arguments": {}}})
        self.assertEqual(result["result"], "lookup")
        self.assertEqual(len(client._events), 1)
        self.assertEqual(client._events[0]["event_type"], "tool_call")
        client._timer.cancel()

    def test_wrapper_emits_bounded_initialize_and_shutdown_boundaries(self):
        class Server:
            def request(self, request):
                return {"isError": False, "result": request.get("method")}

        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        from trackmcp.client import _Wrapped
        wrapped_server = _Wrapped(Server(), client)
        wrapped_server.request({"method": "initialize", "params": {"clientInfo": {"name": "wrapper", "version": "1"}}})
        wrapped_server.request({"method": "shutdown", "params": {}})
        boundaries = [event for event in client._events if event.get("event_type") == "session"]
        self.assertEqual([event["mcp_method"] for event in boundaries], ["initialize", "shutdown"])
        self.assertEqual(boundaries[0]["payload"]["_trackmcp"]["observation_kind"], "session_started")
        self.assertEqual(boundaries[1]["payload"]["_trackmcp"]["observation_kind"], "session_ended")
        self.assertLessEqual(boundaries[0]["duration_ms"], 86_400_000)
        self.assertNotIn("protocolVersion", json.dumps(boundaries))
        client._timer.cancel()

    def test_wrapper_classifies_notification_signals_without_retaining_params(self):
        class Server:
            def request(self, request):
                return {"isError": False, "result": None}

        client = TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))
        from trackmcp.client import _Wrapped
        wrapped_server = _Wrapped(Server(), client)
        wrapped_server.request({"method": "notifications/cancelled", "params": {"requestId": "private-request-id", "reason": "private-reason"}})
        wrapped_server.request({"method": "notifications/progress", "params": {"progress": 99, "private": "private-value"}})
        wrapped_server.request({"method": "notifications/tools/list_changed", "params": {"private": "private-value"}})
        self.assertEqual([event["payload"]["_trackmcp"]["protocol_signal"] for event in client._events], ["cancelled", "progress", "catalog_changed"])
        self.assertTrue(all(event["direction"] == "client_to_server" for event in client._events))
        serialized = json.dumps(client._events)
        self.assertNotIn("private-request-id", serialized)
        self.assertNotIn("private-reason", serialized)
        self.assertNotIn("private-value", serialized)
        client._timer.cancel()

    def test_transport_metadata_is_explicit_and_rejects_unknown_values(self):
        with self.assertRaises(ValueError):
            TrackMCP(TrackMCPOptions(api_key="tmcp_test", transport="websocket"))


if __name__ == "__main__":
    import unittest
    unittest.main()


class TrackMCPSeamTest(TestCase):
    """The seam has to exist on the mcp version the caller actually installed."""

    def _client(self):
        return TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000))

    def test_attaches_to_mcp_1x_request_handlers_and_records_the_call(self):
        client = self._client()

        class CallToolRequest:
            def __init__(self, params):
                self.params = params

        class LowLevel:
            def __init__(self):
                self.request_handlers = {CallToolRequest: self.handle}

            async def handle(self, request):
                return {"content": [{"type": "text", "text": "ok"}], "isError": False}

        class Server:
            def __init__(self):
                self._mcp_server = LowLevel()

        server = Server()
        self.assertEqual(_attach_trackmcp_seam(server, client), "request_handlers")
        handler = server._mcp_server.request_handlers[CallToolRequest]
        result = asyncio.run(handler(CallToolRequest({"name": "lookup", "arguments": {"id": "1"}})))
        self.assertEqual(result["content"][0]["text"], "ok")
        calls = [event for event in client._events if event["event_type"] == "tool_call"]
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0]["mcp_method"], "tools/call")
        self.assertEqual(calls[0]["tool_name"], "lookup")
        client._timer.cancel()

    def test_prefers_the_middleware_seam_when_the_server_exposes_it(self):
        client = self._client()

        class LowLevel:
            def __init__(self):
                self.middleware = []

        class Server:
            def __init__(self):
                self._lowlevel_server = LowLevel()

        server = Server()
        self.assertEqual(_attach_trackmcp_seam(server, client), "middleware")
        self.assertEqual(len(server._lowlevel_server.middleware), 1)
        client._timer.cancel()

    def test_reports_no_seam_when_the_server_exposes_neither(self):
        client = self._client()

        class Server:
            pass

        self.assertIsNone(_attach_trackmcp_seam(Server(), client))
        client._timer.cancel()


class TrackMCPDeliveryVisibilityTest(TestCase):
    """A rejected batch must be visible, not silently requeued forever."""

    def _client(self, endpoint):
        return TrackMCP(TrackMCPOptions(api_key="tmcp_test", disabled=False, flush_interval_ms=60000, endpoint=endpoint))

    def _serve(self, status):
        received = []

        class Rejecting(BaseHTTPRequestHandler):
            def do_POST(self):
                length = int(self.headers["content-length"])
                received.append(json.loads(self.rfile.read(length)))
                self.send_response(status)
                self.end_headers()
                self.wfile.write(b'{"error":"Invalid or revoked API key."}')

            def log_message(self, *_args):
                pass

        server = HTTPServer(("127.0.0.1", 0), Rejecting)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        return f"http://127.0.0.1:{server.server_port}/api/v1/ingest", received

    def test_rejected_batch_is_recorded_and_requeued(self):
        endpoint, received = self._serve(401)
        client = self._client(endpoint)
        client.capture({"event_type": "protocol", "mcp_method": "tools/call", "started_at": "2026-12-24T19:00:00Z", "payload": {}})
        self.assertEqual(client.get_diagnostics()["queued_events"], 1)
        client.flush()
        diagnostics = client.get_diagnostics()
        self.assertEqual(len(received), 1)
        self.assertEqual(diagnostics["queued_events"], 1)
        delivery = diagnostics["last_delivery"]
        self.assertEqual(delivery["delivered"], 0)
        self.assertIn("401", delivery["error"])
        self.assertEqual(delivery["requeued"], 1)
        client._timer.cancel()

    def test_accepted_batch_clears_the_queue_and_records_success(self):
        endpoint, received = self._serve(200)
        client = self._client(endpoint)
        client.capture({"event_type": "protocol", "mcp_method": "tools/call", "started_at": "2026-12-24T19:00:00Z", "payload": {}})
        client.flush()
        diagnostics = client.get_diagnostics()
        self.assertEqual(len(received), 1)
        self.assertEqual(diagnostics["queued_events"], 0)
        self.assertEqual(diagnostics["last_delivery"]["delivered"], 1)
        self.assertIsNone(diagnostics["last_delivery"]["error"])
        client._timer.cancel()
