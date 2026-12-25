import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/repository/supabase";
import { archiveListing, LISTING_FIELDS, type ListingRow } from "@/lib/repository/remove-listing";
import { verifyWithdrawalToken } from "@/lib/repository/withdrawal";

/* Submitter withdrawal: remove your own listing.

   The confirmation screen used to offer a submitter nothing at all, so the
   only way out of the directory was to email support. This route takes the
   listing id plus the token the submit response issued, and archives the row
   through the same path the operator route uses, so the public page 404s, the
   directory and sitemap drop it, and the audit line says the submitter asked. */

const MAX_BODY_BYTES = 2048;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const WITHDRAWAL_REASON = "Withdrawn by the submitter from the submission confirmation screen.";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const requestHost = req.headers.get("x-forwarded-host")?.split(",")[0].trim() || req.headers.get("host") || "";
    return Boolean(requestHost) && new URL(origin).host === requestHost;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Cross-origin requests are not allowed.", 403);

  const admin = getSupabaseAdmin();
  if (!admin) return jsonError("The directory service is not configured.", 503);

  let listingId = "";
  let token = "";
  try {
    const raw = await req.arrayBuffer();
    if (raw.byteLength > MAX_BODY_BYTES) return jsonError("Request is too large.", 413);
    const parsed: unknown = JSON.parse(new TextDecoder().decode(raw));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return jsonError("Invalid JSON body.", 400);
    const body = parsed as Record<string, unknown>;
    listingId = typeof body.listing_id === "string" ? body.listing_id.trim() : "";
    token = typeof body.token === "string" ? body.token.trim() : "";
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  if (!UUID_RE.test(listingId)) return jsonError("A valid listing id is required.", 400);
  if (!token || token.length > 128) return jsonError("A withdrawal token is required.", 400);
  if (!verifyWithdrawalToken(listingId, token)) {
    return jsonError("This withdrawal link is not valid for that listing.", 403);
  }

  const { data, error } = await admin.from("mcp_tools").select(LISTING_FIELDS).eq("id", listingId).maybeSingle();
  if (error) {
    console.error("Withdrawal listing read failed", error);
    return jsonError("Could not read the listing.", 500);
  }
  if (!data) return jsonError("No listing matches that withdrawal link.", 404);

  const row = data as ListingRow;
  if (row.status === "archived") {
    return NextResponse.json(
      { ok: true, already_removed: true, slug: null },
      { headers: { "cache-control": "no-store" } },
    );
  }

  const outcome = await archiveListing(admin, row, {
    actor: "submitter",
    action: "withdrawal",
    reason: WITHDRAWAL_REASON,
  });
  if (!outcome.ok) return jsonError(outcome.error, outcome.status);

  return NextResponse.json(
    { ok: true, already_removed: false, repo_name: outcome.row.repo_name },
    { headers: { "cache-control": "no-store" } },
  );
}
