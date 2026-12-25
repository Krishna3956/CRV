import { NextResponse, type NextRequest } from "next/server";

// The application log recorded no request paths at all, which meant a crash could
// not be tied to a request and an hour went into guessing. This writes one line
// per request to stdout: when it arrived, the method, the path without its query,
// and a coarse client class. Nothing from headers, cookies or bodies is logged.
//
// Known gap, deliberate and documented rather than hidden: this runs before the
// route handler, so it records arrival, not outcome. Status and duration need the
// standalone server's http layer, which is a separate change.
const SAMPLE = Number(process.env.TRACKMCP_REQUEST_LOG_SAMPLE ?? "1");

function clientClass(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  if (ua.includes("trackmcp")) return "sdk";
  if (ua.includes("curl") || ua.includes("wget")) return "cli";
  if (ua.includes("python-urllib") || ua.includes("python-requests") || ua.includes("go-http-client") || ua.includes("okhttp")) return "library";
  if (ua.includes("mozilla")) return "browser";
  if (ua === "") return "none";
  return "other";
}

export function middleware(request: NextRequest) {
  if (SAMPLE < 1 && Math.random() > SAMPLE) return NextResponse.next();
  const { pathname } = request.nextUrl;
  process.stdout.write(
    JSON.stringify({
      t: new Date().toISOString(),
      m: request.method,
      p: pathname,
      c: clientClass(request.headers.get("user-agent") ?? ""),
    }) + "\n",
  );
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp|woff2?)$).*)"],
};
