import { NextResponse } from "next/server.js";

// MCP Server Card for trackmcp.com, in the shape Smithery reads at this exact
// path when it cannot finish an automatic scan (our server needs an API key,
// so the scan hits an auth wall).
// https://smithery.mintlify.dev/docs/build/publish

export const runtime = "nodejs";
export const dynamic = "force-static";

const DAYS_INPUT = {
  type: "object",
  properties: {
    days: {
      type: "number",
      minimum: 1,
      maximum: 90,
      description: "Look-back window in days. 1 to 90, default 7.",
    },
  },
} as const;

const CARD = {
  serverInfo: { name: "TrackMCP", version: "0.1.0" },
  // Absolute URLs: a client reading this card is not on our origin. 180px is
  // the generated apple icon and 96px the favicon; there is no 512px mark yet.
  icons: [
    { src: "https://trackmcp.com/apple-icon", mimeType: "image/png", sizes: ["180x180"] },
    { src: "https://trackmcp.com/favicon.png", mimeType: "image/png", sizes: ["96x96"] },
  ],
  authentication: { required: true, schemes: ["bearer"] },
  tools: [
    {
      name: "failing_tools",
      description: "MCP tools ranked by failed calls in the window, with error counts.",
      inputSchema: DAYS_INPUT,
    },
    {
      name: "unused_tools",
      description: "Tools the server advertises that were never called, plus adoption breadth.",
      inputSchema: DAYS_INPUT,
    },
    {
      name: "clients_calling",
      description: "Which MCP clients and versions are connecting, and how many accounts are active.",
      inputSchema: DAYS_INPUT,
    },
    {
      name: "workflow_completion",
      description: "Completion rate with its source, the funnel, and recent workflows.",
      inputSchema: DAYS_INPUT,
    },
    {
      name: "what_changed",
      description: "Day-by-day activity for the window plus the product's own insights.",
      inputSchema: DAYS_INPUT,
    },
  ],
  resources: [],
  prompts: [],
};

export function GET() {
  return NextResponse.json(CARD, {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=300" },
  });
}
