import { createHmac, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { SITE_URL } from "./seo.ts";

// Shared helpers for the MCP OAuth surface. Everything here is stateless: the
// client registration and the authorization code are HMAC-signed blobs, so the
// only storage the flow needs is the device-session table the CLI already uses
// and the API-key table that already backs /api/mcp.

export const OAUTH_SCOPE = "analytics:read";
export const CODE_TTL_SECONDS = 120;

/** The issuer must be the exact origin the client talked to.
 *
 * Behind App Runner the request URL carries the container's own bind address
 * (0.0.0.0:8080), not the public host, so the origin has to come from the
 * forwarded headers the edge sets. Advertising the bind address would send a
 * client looking for its metadata on a host that does not exist.
 */
export function requestOrigin(request: Request): string {
  // The canonical site is a build-time constant, so it is the primary source:
  // a request header can be spoofed, and the issuer has to be exactly
  // https://trackmcp.com for a client to accept the sign-in it starts. Behind
  // App Runner request.url carries the container's bind address (0.0.0.0:8080),
  // so it is only ever a last resort. Local and preview hosts keep their own
  // origin so development runs stay workable.
  const headers = request.headers;
  const forwardedHost = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || headers.get("host")?.split(",")[0]?.trim() || "";
  const localHost = /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(host)
    || host.endsWith(".vercel.app")
    || host.endsWith(".amazonaws.com");
  if (host && localHost) {
    const forwardedProto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    return `${forwardedProto || "http"}://${host}`;
  }
  return SITE_URL;
}

export function oauthOrigin(request: Request): string {
  // NEXT_PUBLIC_SITE_URL is the explicit override for a preview deployment;
  // otherwise the build-time canonical constant wins and no request header or
  // bind address can move the issuer.
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      /* fall through to the canonical origin */
    }
  }
  return requestOrigin(request);
}

/* The signing key is its own secret. It used to fall back to the Supabase
   service role key, which made the database superuser credential the HMAC key
   for every client id and authorization code: rotating the database key would
   silently invalidate every registered client, and the same secret that
   protects the database would be signing public OAuth blobs. Fail closed
   instead. */
function secret(): string {
  const value = process.env.TRACKMCP_OAUTH_SECRET;
  if (!value) throw new Error("TRACKMCP_OAUTH_SECRET is not configured.");
  return value;
}

/** Every OAuth route checks this first and answers 503 when it is false. */
export function oauthConfigured(): boolean {
  return Boolean(process.env.TRACKMCP_OAUTH_SECRET);
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

export function signPayload(payload: Record<string, unknown>): string {
  const body = b64url(JSON.stringify(payload));
  const mac = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verifyPayload<T extends Record<string, unknown>>(token: string, maxAgeSeconds: number): T | null {
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { iat?: number };
    const issued = typeof payload.iat === "number" ? payload.iat : 0;
    if (!issued || Date.now() / 1000 - issued > maxAgeSeconds) return null;
    return payload;
  } catch {
    return null;
  }
}

export type RegisteredClient = { client_id: string; redirect_uris: string[]; client_name: string };

export function newClientId(redirectUris: string[], clientName: string): string {
  return signPayload({ kind: "client", redirect_uris: redirectUris, client_name: clientName, iat: Math.floor(Date.now() / 1000) });
}

export function readClientId(clientId: string): RegisteredClient | null {
  const payload = verifyPayload<{ kind?: string; redirect_uris?: string[]; client_name?: string }>(clientId, 60 * 60 * 24 * 365);
  if (!payload || payload.kind !== "client" || !Array.isArray(payload.redirect_uris)) return null;
  return { client_id: clientId, redirect_uris: payload.redirect_uris, client_name: typeof payload.client_name === "string" ? payload.client_name : "MCP client" };
}

export function codeChallengeFor(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function newRedemptionId(): string {
  return randomBytes(16).toString("hex");
}
