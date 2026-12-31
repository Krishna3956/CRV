import { NextResponse } from "next/server.js";

// AI Catalog for trackmcp.com. Describes the MCP server this domain publishes
// so directories and clients can discover it without prior configuration.
// https://github.com/Agent-Card/ai-catalog

export const runtime = "nodejs";
export const dynamic = "force-static";

const CATALOG = {
  specVersion: "0.9",
  entries: [
    {
      identifier: "urn:air:trackmcp.com:mcp:trackmcp",
      displayName: "TrackMCP",
      type: "application/mcp-server-card+json",
      url: "https://trackmcp.com/.well-known/ai-catalog/server-card.json",
    },
  ],
};

export function GET() {
  return NextResponse.json(CATALOG, {
    headers: { "content-type": "application/ai-catalog+json", "cache-control": "public, max-age=300" },
  });
}
