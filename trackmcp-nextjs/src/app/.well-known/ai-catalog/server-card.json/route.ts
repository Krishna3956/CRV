import { NextResponse } from "next/server.js";

// MCP Server Card in the ext-server-card shape, referenced by
// /.well-known/ai-catalog.json. Kept on its own path because
// /.well-known/mcp/server-card.json serves the Smithery-compatible card.

export const runtime = "nodejs";
export const dynamic = "force-static";

const CARD = {
  $schema: "https://static.modelcontextprotocol.io/schemas/server-card.schema.json",
  name: "com.trackmcp/trackmcp",
  title: "TrackMCP",
  description:
    "Read-only analytics for your own MCP server: failing tools, unused tools, clients, workflow completion. Authenticates with a TrackMCP workspace API key.",
  version: "0.1.0",
  websiteUrl: "https://trackmcp.com",
  repository: { url: "https://github.com/Krishna3956/CRV", source: "github" },
  remotes: [{ type: "streamable-http", url: "https://trackmcp.com/api/mcp" }],
};

export function GET() {
  return NextResponse.json(CARD, {
    headers: { "content-type": "application/mcp-server-card+json", "cache-control": "public, max-age=300" },
  });
}
