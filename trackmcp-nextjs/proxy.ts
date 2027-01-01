import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

const APP_HOST = "app.trackmcp.com";
const MARKETING_HOSTS = new Set(["trackmcp.com", "www.trackmcp.com"]);

export async function proxy(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host")?.split(",")[0].trim() || request.headers.get("host") || "";

  // The app subdomain shares this deployment with the marketing site. OAuth
  // providers can occasionally return the authorization response to the
  // configured site root instead of the requested callback path. Never render
  // the marketing page with a live code in the query string: hand it to the
  // same callback route used by the normal PKCE flow.
  if (
    request.nextUrl.pathname === "/" &&
    (host === APP_HOST || MARKETING_HOSTS.has(host) || host.endsWith(".awsapprunner.com")) &&
    (request.nextUrl.searchParams.has("code") || request.nextUrl.searchParams.has("error"))
  ) {
    const callback = new URL("/auth/callback", request.url);
    request.nextUrl.searchParams.forEach((value, key) => callback.searchParams.set(key, value));
    return NextResponse.redirect(callback, 307);
  }

  // The app subdomain shares this deployment with the marketing site, but its
  // root should always enter the product instead of rendering the homepage.
  if (process.env.NODE_ENV === "production" && host === APP_HOST && request.nextUrl.pathname === "/") {
    return NextResponse.redirect(new URL("/signin", `https://${APP_HOST}`), 307);
  }

  // The OAuth endpoints are advertised on the marketing host by the metadata
  // documents, so they must answer there: a client that was told the
  // authorization server is trackmcp.com will not follow a redirect to a
  // different host. Refresh the session on them, never move them.
  const oauthEndpoint = request.nextUrl.pathname.startsWith("/api/oauth/");

  const marketingHomepage =
    process.env.NODE_ENV === "production" && MARKETING_HOSTS.has(host) && request.nextUrl.pathname === "/";

  // The marketing hostnames serve the marketing site. Only the product paths
  // in the matcher belong on the app subdomain, so the homepage is rendered
  // here instead of being redirected away from the host the visitor asked for.
  if (process.env.NODE_ENV !== "production" || !MARKETING_HOSTS.has(host) || marketingHomepage || oauthEndpoint) {
    let response = NextResponse.next({ request });
    // TEMPORARY marker: proves which of the two proxy files Next actually
    // loads. Root copy says "root"; src/proxy.ts carries no marker. Remove
    // together with the dead copy once the answer is known.
    response.headers.set("x-trackmcp-proxy-copy", "root");
    const cookieOptions = host.endsWith(".trackmcp.com") || host === "trackmcp.com"
      ? { domain: ".trackmcp.com", path: "/", sameSite: "lax" as const, secure: true }
      : undefined;
    // The marketing homepage has no session to refresh. Skipping the
    // Supabase auth round trip keeps a public page from costing a network
    // call on the single-vCPU origin for every visitor.
    if (request.nextUrl.pathname === "/") return response;

    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      ...(cookieOptions ? { cookieOptions } : {}),
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    await supabase.auth.getUser();
    response.headers.set("x-trackmcp-proxy-copy", "root");
    return response;
  }

  const target = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${APP_HOST}`);
  return NextResponse.redirect(target, 308);
}

export const config = {
  matcher: ["/", "/signin/:path*", "/signup/:path*", "/dashboard/:path*", "/onboarding/:path*", "/auth/callback/:path*", "/api/oauth/:path*"],
};
