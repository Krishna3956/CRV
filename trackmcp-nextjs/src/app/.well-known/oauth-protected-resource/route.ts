import { NextResponse } from "next/server";
import { oauthOrigin, OAUTH_SCOPE } from "../../../lib/oauth.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// RFC 9728 protected resource metadata. A client reads this first: it names the
// resource, then points at the authorization server that issues tokens for it.
export async function GET(request: Request) {
  const origin = oauthOrigin(request);
  return NextResponse.json(
    {
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      scopes_supported: [OAUTH_SCOPE],
      bearer_methods_supported: ["header"],
      resource_documentation: `${origin}/docs/mcp`,
      resource_name: "TrackMCP",
    },
    { headers: { "cache-control": "public, max-age=300" } },
  );
}
