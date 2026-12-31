import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "../../../../lib/repository/supabase.ts";
import { createTrackMCPKey } from "../../../../lib/telemetry/keys.ts";
import { hashDeviceCode, isExpired } from "../../../../lib/cli/device-auth.ts";
import { OAUTH_SCOPE, codeChallengeFor, oauthConfigured, readClientId, verifyPayload } from "../../../../lib/oauth.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

const MAX_OAUTH_KEYS_PER_WORKSPACE = 10;

/* Every redemption mints a long-lived API key, and nothing else on this route
   is rate limited. Ten live OAuth keys for one workspace is already generous
   and it is the only bound on how many a single account can create. */
async function oauthKeyCapReached(
  admin: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  workspaceId: string,
): Promise<boolean> {
  const { count, error } = await admin
    .from("trackmcp_api_keys")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("name", "mcp-oauth")
    .is("revoked_at", null);
  // An unreadable count is not a reason to hand out more keys.
  if (error) return true;
  return (count ?? 0) >= MAX_OAUTH_KEYS_PER_WORKSPACE;
}

function oauthError(error: string, description: string, status = 400) {
  return NextResponse.json({ error, error_description: description }, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  if (!oauthConfigured()) return oauthError("temporarily_unavailable", "Authorization is not configured.", 503);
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
    if (await oauthKeyCapReached(admin, session.approved_workspace_id)) {
      return oauthError("access_denied", "This workspace already has the maximum number of connected clients. Revoke one in account settings first.", 429);
    }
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
      { access_token: generated.key, token_type: "Bearer", scope: OAUTH_SCOPE },
      { headers: { "cache-control": "no-store" } },
    );
  }

  if (grantType === "authorization_code") {
    const code = String(form.get("code") || "");
    const verifier = String(form.get("code_verifier") || "");
    const redirectUri = String(form.get("redirect_uri") || "");
    const payload = verifyPayload<{ kind?: string; n?: string; wid?: string; cid?: string; cc?: string; ru?: string }>(code, 180);
    if (!payload || payload.kind !== "code" || !payload.wid || !payload.n) return oauthError("invalid_grant", "The authorization code is invalid or expired.");
    if (clientId && payload.cid && clientId !== payload.cid) return oauthError("invalid_grant", "The authorization code was issued to another client.");
    if (payload.ru && redirectUri && redirectUri !== payload.ru) return oauthError("invalid_grant", "redirect_uri does not match the authorization request.");
    if (!verifier) return oauthError("invalid_request", "code_verifier is required.");
    // No challenge on the code means no PKCE binding, and a code with no
    // binding is a bearer token for the workspace. Refuse it.
    if (!payload.cc) return oauthError("invalid_grant", "The authorization code is not bound to a PKCE challenge.");
    if (codeChallengeFor(verifier) !== payload.cc) return oauthError("invalid_grant", "PKCE verification failed.");
    const client = clientId ? readClientId(clientId) : null;
    if (clientId && !client) return oauthError("invalid_client", "Unknown client_id.");
    if (await oauthKeyCapReached(admin, payload.wid)) {
      return oauthError("access_denied", "This workspace already has the maximum number of connected clients. Revoke one in account settings first.", 429);
    }
    // Single use: the update is the guard. Two concurrent redemptions of the
    // same code cannot both match a row that is still unredeemed.
    const claimed = await admin
      .from("mcp_oauth_authorization_codes")
      .update({ redeemed_at: new Date().toISOString() })
      .eq("nonce", payload.n)
      .is("redeemed_at", null)
      .gt("expires_at", new Date().toISOString())
      .select("nonce")
      .maybeSingle();
    if (claimed.error || !claimed.data) return oauthError("invalid_grant", "This authorization code has already been used or has expired.");
    const generated = createTrackMCPKey();
    const created = await admin
      .from("trackmcp_api_keys")
      .insert({ workspace_id: payload.wid, name: "mcp-oauth", key_prefix: generated.prefix, key_hash: generated.hash })
      .select("id")
      .single();
    if (created.error || !created.data) return oauthError("server_error", "Could not create the access token.", 500);
    return NextResponse.json(
      { access_token: generated.key, token_type: "Bearer", scope: OAUTH_SCOPE },
      { headers: { "cache-control": "no-store" } },
    );
  }

  return oauthError("unsupported_grant_type", "Supported grants: authorization_code, device_code.");
}
