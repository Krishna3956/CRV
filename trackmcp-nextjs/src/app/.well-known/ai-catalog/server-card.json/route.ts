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
  remotes: [
    {
      type: "streamable-http",
      url: "https://trackmcp.com/api/mcp",
      // Declaring the header is what lets a directory show the auth type
      // instead of "Unknown": PulseMCP reads endpoints and auth from this card.
      headers: [
        {
          name: "Authorization",
          value: "Bearer {trackmcp_api_key}",
          description: "TrackMCP workspace API key, sent as a bearer token.",
          variables: {
            trackmcp_api_key: {
              description: "Your TrackMCP workspace API key. Dashboard, Setup, Connection keys.",
            },
          },
        },
      ],
    },
  ],
};

export function GET() {
  return NextResponse.json(CARD, {
    headers: { "content-type": "application/mcp-server-card+json", "cache-control": "public, max-age=300" },
  });
}
