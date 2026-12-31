import { NextResponse } from "next/server";
import { getSupabaseServer } from "../../../../lib/auth/supabase-server.ts";
import { getSupabaseAdmin } from "../../../../lib/repository/supabase.ts";
import { CODE_TTL_SECONDS, newRedemptionId, oauthConfigured, oauthOrigin, readClientId, signPayload } from "../../../../lib/oauth.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Authorization-code + PKCE endpoint. The browser part is the account step:
// a signed-in user approves, and if they are not signed in they are sent to the
// normal sign-in page and come straight back here.
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] as string);
}

/* A session refresh inside getUser() only survives if its Set-Cookie headers
   land on the response that actually leaves. getSupabaseServer writes them onto
   a response it is handed, and every return after the auth call used to build
   its own response afterwards, so a refresh during the consent hop was thrown
   away and the user arrived at the next step looking signed out. */
function carrySession(response: NextResponse, session: NextResponse): NextResponse {
  for (const cookie of session.headers.getSetCookie()) response.headers.append("set-cookie", cookie);
  return response;
}

function redirectWithError(redirectUri: string, state: string, error: string, description: string) {
  const url = new URL(redirectUri);
  url.searchParams.set("error", error);
  url.searchParams.set("error_description", description);
  if (state) url.searchParams.set("state", state);
  return NextResponse.redirect(url.toString(), 302);
}

export async function GET(request: Request) {
  if (!oauthConfigured()) return NextResponse.json({ error: "temporarily_unavailable" }, { status: 503 });
  const url = new URL(request.url);
  const clientId = url.searchParams.get("client_id") || "";
  const redirectUri = url.searchParams.get("redirect_uri") || "";
  const state = url.searchParams.get("state") || "";
  const codeChallenge = url.searchParams.get("code_challenge") || "";
  const method = url.searchParams.get("code_challenge_method") || "";
  const responseType = url.searchParams.get("response_type") || "";
  if (responseType !== "code") return NextResponse.json({ error: "unsupported_response_type" }, { status: 400 });
  if (method && method !== "S256") return NextResponse.json({ error: "invalid_request", error_description: "Only S256 PKCE is supported." }, { status: 400 });
  if (!codeChallenge) return NextResponse.json({ error: "invalid_request", error_description: "code_challenge is required." }, { status: 400 });
  const client = readClientId(clientId);
  if (!client) return NextResponse.json({ error: "invalid_client" }, { status: 400 });
  if (!client.redirect_uris.includes(redirectUri)) return NextResponse.json({ error: "invalid_redirect_uri" }, { status: 400 });

  const session = new NextResponse(null);
  const supabase = await getSupabaseServer(session);
  const user = await supabase.auth.getUser();
  if (!user.data.user) {
    // /login is a 404 on the site; /signin is the route that exists and
    // redirects to the app host that actually holds the sign-in form.
    //
    // The origin has to be the same one the metadata advertises, not
    // request.url: behind App Runner that is the container bind address, so
    // this redirect sent the browser to https://0.0.0.0:8080/signin and the
    // flow died at the sign-in step even after the issuer was fixed.
    const next = new URL("/signin", oauthOrigin(request));
    next.searchParams.set("next", url.pathname + url.search);
    return carrySession(NextResponse.redirect(next.toString(), 302), session);
  }
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "temporarily_unavailable" }, { status: 503 });
  const membership = await admin
    .from("trackmcp_workspace_members")
    .select("workspace_id")
    .eq("user_id", user.data.user.id)
    .limit(1)
    .maybeSingle();
  if (membership.error) return NextResponse.json({ error: "server_error" }, { status: 500 });
  if (!membership.data) return carrySession(redirectWithError(redirectUri, state, "access_denied", "Create a TrackMCP workspace first."), session);

  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect ${escapeHtml(client.client_name)} to TrackMCP</title><style>body{font:16px/1.5 system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#0b0f14;color:#e8eef6}main{max-width:26rem;padding:2rem;border:1px solid #1e2a38;border-radius:12px;background:#111823}button{font:inherit;padding:.7rem 1.1rem;border-radius:8px;border:0;background:#2f81f7;color:#fff;cursor:pointer}a{color:#9fb3c8}</style></head><body><main><h1 style="font-size:1.25rem;margin:0 0 .75rem">Connect ${escapeHtml(client.client_name)}</h1><p>${escapeHtml(client.client_name)} is asking to read your TrackMCP analytics: which tools fail, which are never called, who is calling, and whether workflows complete.</p><p style="color:#9fb3c8">Signed in as ${escapeHtml(user.data.user.email || "your account")}. Read-only. You can revoke this from your account settings.</p><form method="post"><input type="hidden" name="client_id" value="${escapeHtml(clientId)}"><input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}"><input type="hidden" name="state" value="${escapeHtml(state)}"><input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}"><button type="submit">Allow read-only access</button></form></main></body></html>`;
  return carrySession(new NextResponse(body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }), session);
}

export async function POST(request: Request) {
  if (!oauthConfigured()) return NextResponse.json({ error: "temporarily_unavailable" }, { status: 503 });
  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  const clientId = String(form.get("client_id") || "");
  const redirectUri = String(form.get("redirect_uri") || "");
  const state = String(form.get("state") || "");
  const codeChallenge = String(form.get("code_challenge") || "");
  const method = String(form.get("code_challenge_method") || "");
  // The GET page requires a challenge; this is the request that actually grants
  // the code, so it has to require one too. Without this an empty challenge
  // reached the token endpoint and PKCE was skipped there.
  if (!codeChallenge) return NextResponse.json({ error: "invalid_request", error_description: "code_challenge is required." }, { status: 400 });
  if (method && method !== "S256") return NextResponse.json({ error: "invalid_request", error_description: "Only S256 PKCE is supported." }, { status: 400 });
  const client = readClientId(clientId);
  if (!client || !client.redirect_uris.includes(redirectUri)) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  const session = new NextResponse(null);
  const supabase = await getSupabaseServer(session);
  const user = await supabase.auth.getUser();
  if (!user.data.user) return carrySession(NextResponse.json({ error: "login_required" }, { status: 401 }), session);
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "temporarily_unavailable" }, { status: 503 });
  const membership = await admin
    .from("trackmcp_workspace_members")
    .select("workspace_id")
    .eq("user_id", user.data.user.id)
    .limit(1)
    .maybeSingle();
  if (membership.error || !membership.data) return carrySession(redirectWithError(redirectUri, state, "access_denied", "No workspace for this account."), session);
  // The code carries a nonce and a matching row, so the token endpoint can
  // refuse the second redemption of the same code. A signed blob alone can be
  // replayed for its whole lifetime.
  const nonce = newRedemptionId();
  const stored = await admin.from("mcp_oauth_authorization_codes").insert({
    nonce,
    workspace_id: membership.data.workspace_id,
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge: codeChallenge,
    expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString(),
  });
  if (stored.error) return carrySession(NextResponse.json({ error: "server_error" }, { status: 500 }), session);
  const code = signPayload({
    kind: "code",
    n: nonce,
    wid: membership.data.workspace_id,
    cid: clientId,
    cc: codeChallenge,
    ru: redirectUri,
    iat: Math.floor(Date.now() / 1000),
  });
  const target = new URL(redirectUri);
  target.searchParams.set("code", code);
  if (state) target.searchParams.set("state", state);
  return carrySession(NextResponse.redirect(target.toString(), 302), session);
}
