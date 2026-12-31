import { NextResponse } from "next/server";
import { oauthOrigin, OAUTH_SCOPE } from "../../../lib/oauth.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// RFC 8414 authorization server metadata. The issuer must be the exact origin
// the client is talking to: Claude Code fails a sign-in whose authorization
// response names an unexpected issuer.
export async function GET(request: Request) {
  const origin = oauthOrigin(request);
  return NextResponse.json(
    {
      issuer: origin,
      authorization_endpoint: `${origin}/api/oauth/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      device_authorization_endpoint: `${origin}/api/oauth/device`,
      scopes_supported: [OAUTH_SCOPE],
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "urn:ietf:params:oauth:grant-type:device_code"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      service_documentation: `${origin}/docs/mcp`,
    },
    { headers: { "cache-control": "public, max-age=300" } },
  );
}
