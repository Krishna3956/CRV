/* The server half of the takedown email: resolve the submitter address and hand
   it to the pure builder/sender in listing-email.ts.

   The recipient is resolved here rather than in the operator route on purpose.
   The admin PATCH endpoint's contract test asserts that route.ts never mentions
   submitter_email, so the operator API stays free of personal data and the
   address is only ever read at send time. */

import { getSupabaseAdmin } from "@/lib/repository/supabase";
import { sendListingDecisionEmail, type SendResult } from "@/lib/notifications/listing-email";

export async function sendListingRemovedEmail({
  toolId,
  repoName,
  listingUrl,
  fetchImpl = fetch,
}: {
  toolId: string;
  repoName: string;
  listingUrl: string;
  fetchImpl?: typeof fetch;
}): Promise<SendResult> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { sent: false, skipped: "not_configured" };
  const { data, error } = await supabase.from("mcp_tools").select("submitter_email").eq("id", toolId).maybeSingle();
  if (error) {
    console.error("Listing recipient lookup failed", { toolId });
    return { sent: false, error: "recipient lookup failed" };
  }
  const to = typeof data?.submitter_email === "string" ? data.submitter_email : "";
  return sendListingDecisionEmail({
    to,
    email: { decision: "removed", repoName, listingUrl },
    idempotencyKey: `listing-${toolId}-removed`,
    fetchImpl,
  });
}
