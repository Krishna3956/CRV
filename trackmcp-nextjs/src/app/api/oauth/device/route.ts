import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "../../../../lib/repository/supabase.ts";
import { oauthOrigin } from "../../../../lib/oauth.ts";
import {
  createDeviceCode,
  createUserCode,
  DEVICE_SESSION_TTL_SECONDS,
  DEVICE_POLL_INTERVAL_SECONDS,
  hashDeviceCode,
  normalizeBounded,
  normalizePackageManager,
} from "../../../../lib/cli/device-auth.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// RFC 8628 device authorization. This is the same session table the CLI uses;
// the only new part is the OAuth-shaped response and the verification URL that
// already exists at /device.
export async function POST(request: Request) {
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "temporarily_unavailable" }, { status: 503 });
  const form = await request.formData().catch(() => null);
  const clientId = typeof form?.get("client_id") === "string" ? String(form?.get("client_id")) : "";
  if (!clientId) return NextResponse.json({ error: "invalid_client", error_description: "client_id is required." }, { status: 400 });
  const deviceCode = createDeviceCode();
  const userCode = createUserCode();
  const expiresAt = new Date(Date.now() + DEVICE_SESSION_TTL_SECONDS * 1000).toISOString();
  const insert = await admin.from("trackmcp_cli_device_sessions").insert({
    device_code_hash: hashDeviceCode(deviceCode),
    user_code_hash: hashDeviceCode(userCode),
    status: "pending",
    client_version: normalizeBounded("mcp", 64, "unknown"),
    platform: normalizeBounded("mcp", 64, "unknown"),
    package_manager: normalizePackageManager("mcp"),
    sdk_package: normalizeBounded("trackmcp-mcp", 128, "@trackmcp/sdk"),
    expires_at: expiresAt,
  });
  if (insert.error) {
    console.error("MCP device session creation failed", { code: insert.error.code, message: insert.error.message });
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
  // The verification page must sit on the same origin as the issuer. The CLI
  // helper points at app.trackmcp.com, and a client that discovers the
  // authorization server on trackmcp.com will not accept a code page elsewhere.
  const origin = oauthOrigin(request);
  return NextResponse.json(
    {
      device_code: deviceCode,
      user_code: userCode,
      verification_uri: `${origin}/device`,
      verification_uri_complete: `${origin}/device?user_code=${encodeURIComponent(userCode)}`,
      expires_in: DEVICE_SESSION_TTL_SECONDS,
      interval: DEVICE_POLL_INTERVAL_SECONDS,
    },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}
