import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { createAnalyticsHandler } from "../v1/analytics/handlers.ts";
import { requestOrigin } from "../../../lib/oauth.ts";

// Read-only MCP surface over the existing workspace analytics API.
//
// Every tool answers by calling the same authenticated handler the dashboard
// uses, with the caller's own Authorization header. That handler resolves the
// workspace from the API key, so a caller can only ever read its own data and
// this route never touches Supabase or the database schema directly. Nothing
// here writes, and there is no admin path.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const analytics = createAnalyticsHandler();

const DAYS = z
  .number()
  .int()
  .min(1)
  .max(90)
  .optional()
  .describe("Look-back window in days. 1 to 90, default 7.");

type AnalyticsPayload = Record<string, unknown>;

async function loadAnalytics(request: Request, days: number): Promise<AnalyticsPayload> {
  const url = new URL("/api/v1/analytics", request.url);
  url.searchParams.set("days", String(days));
  const headers = new Headers();
  const authorization = request.headers.get("authorization");
  if (authorization) headers.set("authorization", authorization);
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  const response = await analytics(new Request(url, { method: "GET", headers }));
  const body = (await response.json()) as AnalyticsPayload;
  if (!response.ok) {
    throw new Error(typeof body.error === "string" ? body.error : `Analytics request failed with status ${response.status}.`);
  }
  return body;
}

function slice(value: unknown, limit: number) {
  return Array.isArray(value) ? value.slice(0, limit) : value ?? null;
}

function textResult(payload: Record<string, unknown>) {
  return { content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }] };
}

function buildServer(request: Request) {
  const server = new McpServer(
    { name: "trackmcp", version: "0.1.0" },
    {
      instructions:
        "Read-only analytics for the TrackMCP workspace that owns the API key you authenticated with. Use these tools to see which MCP tools are failing, which are never called, which clients are connecting, whether workflows complete, and what changed recently.",
    },
  );

  server.registerTool(
    "failing_tools",
    {
      title: "Failing tools",
      description: "MCP tools ranked by failed calls in the window, with the error counts the workspace already records.",
      inputSchema: { days: DAYS },
    },
    async ({ days }) => {
      const payload = await loadAnalytics(request, days ?? 7);
      return textResult({
        range_days: payload.range_days ?? null,
        tool_calls: payload.tool_calls ?? null,
        errors: payload.errors ?? null,
        issue_activity: payload.issue_activity ?? null,
        tools: slice(payload.tools, 25),
      });
    },
  );

  server.registerTool(
    "unused_tools",
    {
      title: "Tools nobody calls",
      description: "Tools the server advertises that were never called in the window, plus adoption breadth.",
      inputSchema: { days: DAYS },
    },
    async ({ days }) => {
      const payload = await loadAnalytics(request, days ?? 30);
      return textResult({
        range_days: payload.range_days ?? null,
        tool_adoption: payload.tool_adoption ?? null,
        unused_tools: slice(payload.unused_tools, 50),
      });
    },
  );

  server.registerTool(
    "clients_calling",
    {
      title: "Clients calling this server",
      description: "Which MCP clients and versions are connecting, and how many distinct accounts are active.",
      inputSchema: { days: DAYS },
    },
    async ({ days }) => {
      const payload = await loadAnalytics(request, days ?? 30);
      return textResult({
        range_days: payload.range_days ?? null,
        clients: slice(payload.clients, 25),
        account_summary: payload.account_summary ?? null,
      });
    },
  );

  server.registerTool(
    "workflow_completion",
    {
      title: "Workflow completion",
      description: "Whether started work finishes: completion rate with its source, the funnel, and recent workflows.",
      inputSchema: { days: DAYS },
    },
    async ({ days }) => {
      const payload = await loadAnalytics(request, days ?? 7);
      return textResult({
        range_days: payload.range_days ?? null,
        completion_rate: payload.completion_rate ?? null,
        completion_source: payload.completion_source ?? null,
        correlation_quality: payload.correlation_quality ?? null,
        funnel: payload.funnel ?? null,
        workflows: slice(payload.workflows, 20),
      });
    },
  );

  server.registerTool(
    "what_changed",
    {
      title: "What changed recently",
      description: "Day-by-day activity for the window plus the product's own insights for the same period.",
      inputSchema: { days: DAYS },
    },
    async ({ days }) => {
      const payload = await loadAnalytics(request, days ?? 14);
      return textResult({
        range_days: payload.range_days ?? null,
        timeline: payload.timeline ?? null,
        journey_activity: payload.journey_activity ?? null,
        insights: slice(payload.insights, 25),
      });
    },
  );

  return server;
}

// A client that has no credential must be told where to get one. MCP clients
// only start an OAuth flow when the HTTP response is a 401 carrying
// WWW-Authenticate; an error inside the JSON-RPC body is invisible to them.
const RESOURCE_METADATA = "/.well-known/oauth-protected-resource";

function unauthorized(request: Request) {
  const origin = requestOrigin(request);
  return new Response(
    JSON.stringify({ error: "unauthorized", error_description: "Sign in or provide a workspace API key." }),
    {
      status: 401,
      headers: {
        "content-type": "application/json",
        "www-authenticate": `Bearer resource_metadata="${origin}${RESOURCE_METADATA}"`,
        "cache-control": "no-store",
      },
    },
  );
}

function hasCredential(request: Request) {
  if (request.headers.get("authorization")) return true;
  const cookie = request.headers.get("cookie");
  return Boolean(cookie && cookie.trim());
}

async function isToolCall(request: Request) {
  try {
    const body = (await request.clone().json()) as { method?: unknown } | null;
    return Boolean(body && body.method === "tools/call");
  } catch {
    return false;
  }
}

const ACCEPTS_EVENT_STREAM = /text\/event-stream/i;
const ACCEPTS_JSON = /application\/json/i;
const ACCEPTS_ANY = /(\*\/\*|application\/\*)/i;

/**
 * Pull the single JSON-RPC message out of an SSE body. Returns null when the
 * body does not contain exactly the shape we can safely re-serve as JSON, so a
 * real failure is never masked by this path.
 */
function singleMessageFromEventStream(body: string): unknown | null {
  const payloads: string[] = [];
  for (const block of body.split(/\r?\n\r?\n/)) {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n")
      .trim();
    if (data) payloads.push(data);
  }
  if (payloads.length === 0) return null;
  try {
    // The last message is the response for the request; earlier ones, if any,
    // are notifications the client did not ask for.
    return JSON.parse(payloads[payloads.length - 1]) as unknown;
  } catch {
    return null;
  }
}

/** How to answer a POST with the given Accept header. */
function planFor(method: string, accept: string): "passthrough" | "json" | "stream" {
  if (method !== "POST") return "passthrough";
  const wantsStream = ACCEPTS_EVENT_STREAM.test(accept);
  const wantsJson = ACCEPTS_JSON.test(accept) || ACCEPTS_ANY.test(accept) || accept.trim() === "";
  // The spec's header pair (both), or a client that will take neither of the
  // two media types we serve (neither): the transport answers, unchanged.
  if (wantsStream === wantsJson) return "passthrough";
  return wantsJson ? "json" : "stream";
}

async function handle(request: Request) {
  if (request.method === "POST" && !hasCredential(request) && (await isToolCall(request))) {
    return unauthorized(request);
  }
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  const server = buildServer(request);
  await server.connect(transport);

  // GET and DELETE keep the unchanged behaviour: GET opens the notification
  // stream, DELETE ends the session, and neither has a body to replay.
  if (request.method !== "POST") return transport.handleRequest(request);

  const plan = planFor(request.method, request.headers.get("accept") ?? "");
  if (plan === "passthrough") return transport.handleRequest(request);

  // Replay the same request with a permissive Accept header, then give the
  // client the media type it asked for.
  const body = await request.text();
  const headers = new Headers(request.headers);
  headers.set("accept", "application/json, text/event-stream");
  const streamed = await transport.handleRequest(new Request(request.url, { method: request.method, headers, body }));

  const contentType = streamed.headers.get("content-type") ?? "";
  if (!streamed.ok || !streamed.body || !contentType.includes("text/event-stream")) {
    // A 401, a 406 or any other error passes through untouched.
    return streamed;
  }
  // A client that asked for the stream only: hand it the stream untouched.
  if (plan === "stream") return streamed;

  const message = singleMessageFromEventStream(await streamed.text());
  if (message === null) return streamed;
  return new Response(JSON.stringify(message), {
    status: 200,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export { handle as GET, handle as POST, handle as DELETE };
