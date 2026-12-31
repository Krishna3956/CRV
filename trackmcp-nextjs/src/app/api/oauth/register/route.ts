import { NextResponse } from "next/server";
import { newClientId, oauthConfigured } from "../../../../lib/oauth.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// RFC 7591 dynamic client registration. The client id is a signed blob, so a
// registration needs no table and no cleanup: it carries its own redirect
// allow-list, and the token endpoint re-verifies the signature.
export async function POST(request: Request) {
  if (!oauthConfigured()) {
    return NextResponse.json({ error: "temporarily_unavailable", error_description: "Authorization is not configured." }, { status: 503 });
  }
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_client_metadata", error_description: "Expected a JSON body." }, { status: 400 });
  }
  const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris.filter((value): value is string => typeof value === "string") : [];
  if (redirectUris.length === 0) {
    return NextResponse.json({ error: "invalid_redirect_uri", error_description: "redirect_uris is required." }, { status: 400 });
  }
  for (const uri of redirectUris) {
    try {
      const parsed = new URL(uri);
      const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname);
      if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && loopback)) {
        return NextResponse.json({ error: "invalid_redirect_uri", error_description: "Redirect URIs must be https, or http on loopback." }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ error: "invalid_redirect_uri", error_description: "A redirect URI is not a valid URL." }, { status: 400 });
    }
  }
  const clientName = typeof body.client_name === "string" && body.client_name.trim() ? body.client_name.trim().slice(0, 120) : "MCP client";
  const clientId = newClientId(redirectUris, clientName);
  return NextResponse.json(
    {
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ["authorization_code", "urn:ietf:params:oauth:grant-type:device_code"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    { status: 201, headers: { "cache-control": "no-store" } },
  );
}
