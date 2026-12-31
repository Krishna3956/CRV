import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "../../../../lib/repository/supabase.ts";
import { createTrackMCPKey } from "../../../../lib/telemetry/keys.ts";
import { hashDeviceCode, isExpired } from "../../../../lib/cli/device-auth.ts";
import { OAUTH_SCOPE, codeChallengeFor, readClientId, verifyPayload } from "../../../../lib/oauth.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

function oauthError(error: string, description: string, status = 400) {
  return NextResponse.json({ error, error_description: description }, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const admin = getSupabaseAdmin();
  if (!admin) return oauthError("temporarily_unavailable", "Authorization is not configured.", 503);
  const form = await request.formData().catch(() => null);
  if (!form) return oauthError("invalid_request", "Expected a form-encoded body.");
  const grantType = String(form.get("grant_type") || "");
  const clientId = String(form.get("client_id") || "");

  if (grantType === DEVICE_GRANT) {
    const deviceCode = String(form.get("device_code") || "");
    if (deviceCode.length < 32 || deviceCode.length > 128) return oauthError("invalid_grant", "Invalid device code.");
    const lookup = await admin
      .from("trackmcp_cli_device_sessions")
      .select("id, status, expires_at, approved_workspace_id")
      .eq("device_code_hash", hashDeviceCode(deviceCode))
      .maybeSingle();
    if (lookup.error || !lookup.data) return oauthError("invalid_grant", "Invalid device code.");
    const session = lookup.data as { id: string; status: string; expires_at: string; approved_workspace_id: string | null };
    if (session.status === "denied") return oauthError("access_denied", "The request was denied.");
    if (session.status === "redeemed" || session.status === "redeeming") return oauthError("invalid_grant", "This device code has already been used.");
    if (isExpired(session.expires_at) || session.status === "expired") return oauthError("expired_token", "The device code expired.");
    if (session.status !== "approved" || !session.approved_workspace_id) return oauthError("authorization_pending", "The user has not approved yet.");
    // Claim the session before minting the key so two concurrent polls cannot
    // both produce a token.
    const claimed = await admin
      .from("trackmcp_cli_device_sessions")
      .update({ status: "redeeming", redeemed_at: new Date().toISOString() })
      .eq("id", session.id)
      .eq("status", "approved")
      .select("id, approved_workspace_id")
      .maybeSingle();
    if (claimed.error || !claimed.data) return oauthError("invalid_grant", "This device code has already been used.");
    const generated = createTrackMCPKey();
    const created = await admin
      .from("trackmcp_api_keys")
      .insert({ workspace_id: claimed.data.approved_workspace_id, name: "mcp-oauth", key_prefix: generated.prefix, key_hash: generated.hash })
      .select("id")
      .single();
    if (created.error || !created.data) return oauthError("server_error", "Could not create the access token.", 500);
    await admin.from("trackmcp_cli_device_sessions").update({ status: "redeemed", created_key_id: created.data.id }).eq("id", session.id);
    return NextResponse.json(
      { access_token: generated.key, token_type: "Bearer", scope: OAUTH_SCOPE, expires_in: 31536000 },
      { headers: { "cache-control": "no-store" } },
    );
  }

  if (grantType === "authorization_code") {
    const code = String(form.get("code") || "");
    const verifier = String(form.get("code_verifier") || "");
    const redirectUri = String(form.get("redirect_uri") || "");
    const payload = verifyPayload<{ kind?: string; wid?: string; cid?: string; cc?: string; ru?: string }>(code, 180);
    if (!payload || payload.kind !== "code" || !payload.wid) return oauthError("invalid_grant", "The authorization code is invalid or expired.");
    if (clientId && payload.cid && clientId !== payload.cid) return oauthError("invalid_grant", "The authorization code was issued to another client.");
    if (payload.ru && redirectUri && redirectUri !== payload.ru) return oauthError("invalid_grant", "redirect_uri does not match the authorization request.");
    if (!verifier) return oauthError("invalid_request", "code_verifier is required.");
    if (payload.cc && codeChallengeFor(verifier) !== payload.cc) return oauthError("invalid_grant", "PKCE verification failed.");
    const client = clientId ? readClientId(clientId) : null;
    if (clientId && !client) return oauthError("invalid_client", "Unknown client_id.");
    const generated = createTrackMCPKey();
    const created = await admin
      .from("trackmcp_api_keys")
      .insert({ workspace_id: payload.wid, name: "mcp-oauth", key_prefix: generated.prefix, key_hash: generated.hash })
      .select("id")
      .single();
    if (created.error || !created.data) return oauthError("server_error", "Could not create the access token.", 500);
    return NextResponse.json(
      { access_token: generated.key, token_type: "Bearer", scope: OAUTH_SCOPE, expires_in: 31536000 },
      { headers: { "cache-control": "no-store" } },
    );
  }

  return oauthError("unsupported_grant_type", "Supported grants: authorization_code, device_code.");
}
