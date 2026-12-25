import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/repository/supabase";
import { checkOperator } from "@/lib/repository/operator-session";
import { archiveListing, findListingBySlug, listingSlug } from "@/lib/repository/remove-listing";

/* Operator route: remove one directory listing by its slug.

   Before this, removing a listing meant opening Supabase and running SQL by
   hand. This route does the same thing through the product: it is reachable
   only from the owner's signed-in dashboard session, it archives the row
   (which is what makes the public page 404 and drops the URL from the
   directory and the sitemap), and it writes an audit line with the actor, the
   reason and a before/after snapshot. */

const MAX_BODY_BYTES = 4096;
const MAX_SLUG_LENGTH = 200;
const MAX_REASON_LENGTH = 500;
const DEFAULT_REASON = "Removed from the directory by the site operator.";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

/* A state-changing route on a cookie session: refuse a request that another
   site's page made on the operator's behalf. A browser always sends Origin on
   a cross-site POST; a request without one (curl, a server) still needs the
   session cookie, so it cannot act on someone else's behalf. */
function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const requestHost = req.headers.get("x-forwarded-host")?.split(",")[0].trim() || req.headers.get("host") || "";
    return Boolean(requestHost) && originHost === requestHost;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Cross-origin requests are not allowed.", 403);

  const session = await checkOperator();
  if (session.state === "anonymous") return jsonError("Sign in required.", 401);
  if (session.state === "signed_in_not_operator") return jsonError("This account cannot remove listings.", 403);

  const admin = getSupabaseAdmin();
  if (!admin) return jsonError("The directory service is not configured.", 503);

  let slug = "";
  let reason = "";
  try {
    const raw = await req.arrayBuffer();
    if (raw.byteLength > MAX_BODY_BYTES) return jsonError("Request is too large.", 413);
    const parsed: unknown = JSON.parse(new TextDecoder().decode(raw));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return jsonError("Invalid JSON body.", 400);
    const body = parsed as Record<string, unknown>;
    slug = typeof body.slug === "string" ? body.slug.trim() : "";
    reason = typeof body.reason === "string" ? body.reason.trim() : "";
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  if (!slug) return jsonError("A listing slug is required.", 400);
  if (slug.length > MAX_SLUG_LENGTH) return jsonError("That slug is too long.", 400);
  if (/[\u0000-\u001f\u007f]/.test(slug)) return jsonError("That slug is not valid.", 400);
  if (reason.length > MAX_REASON_LENGTH) return jsonError("Keep the reason under 500 characters.", 400);

  let row;
  try {
    row = await findListingBySlug(admin, slug);
  } catch (error) {
    console.error("Listing lookup failed", error);
    return jsonError("Could not read the listing.", 500);
  }
  // A slug nobody can reach reads as not found: it never existed, or it was
  // already removed. Either way there is nothing here to take down.
  if (!row) return jsonError("No listing matches that slug.", 404);

  const outcome = await archiveListing(admin, row, {
    actor: session.user.email,
    action: "takedown",
    reason: reason || DEFAULT_REASON,
  });
  if (!outcome.ok) return jsonError(outcome.error, outcome.status);

  return NextResponse.json(
    {
      ok: true,
      slug: listingSlug(outcome.row),
      removed: {
        id: outcome.row.id,
        repo_name: outcome.row.repo_name,
        github_url: outcome.row.github_url,
        status: outcome.row.status,
        removed_at: outcome.row.updated_at,
      },
    },
    { headers: { "cache-control": "no-store" } },
  );
}
