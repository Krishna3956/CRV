/* Listing decision emails.

   Nothing in the app sent mail before this: Supabase's SMTP only carries auth
   mail, Web3Forms only posts to the owner's inbox, and the Brevo integration is
   a form relay with no API key. So the sender here talks to Resend's HTTP API
   and reports `not_configured` when no key is present, which lets the behaviour
   ship and be reviewed before a sending credential exists. Every caller is
   expected to treat the send as best effort: a listing change must never be
   rolled back because an email failed.

   Wording note: the reason an admin records for archiving a listing is written
   for internal use, so it is deliberately not part of the submitter's email. */

export type ListingDecision = "approved" | "removed";

export type ListingDecisionEmail = {
  decision: ListingDecision;
  repoName: string;
  listingUrl: string;
};

export type NotificationSender = { configured: boolean; from: string };

export type SendResult = {
  sent: boolean;
  skipped?: "not_configured" | "no_recipient" | "invalid_recipient";
  error?: string;
};

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const FROM_FALLBACK = "TrackMCP <hey@trackmcp.com>";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function notificationSender(): NotificationSender {
  return {
    configured: Boolean(process.env.RESEND_API_KEY),
    from: process.env.TRACKMCP_EMAIL_FROM || FROM_FALLBACK,
  };
}

export function listingDecisionSubject({ decision, repoName }: ListingDecisionEmail): string {
  return decision === "approved" ? `${repoName} is live on TrackMCP` : `${repoName} was removed from TrackMCP`;
}

export function listingDecisionText({ decision, repoName, listingUrl }: ListingDecisionEmail): string {
  if (decision === "approved") {
    return [
      "Hi,",
      "",
      `Thanks for submitting ${repoName} to TrackMCP. It's live in the directory:`,
      "",
      listingUrl,
      "",
      "If anything on the listing looks wrong, reply to this email and I'll take a look.",
      "",
      "Thanks,",
      "Krishna",
      "Founder, TrackMCP",
    ].join("\n");
  }
  return [
    "Hi,",
    "",
    `We took ${repoName} out of the TrackMCP directory.`,
    "",
    "If you think that is a mistake, reply to this email.",
    "",
    "Thanks,",
    "Krishna",
    "Founder, TrackMCP",
  ].join("\n");
}

export async function sendListingDecisionEmail({
  to,
  email,
  idempotencyKey,
  fetchImpl = fetch,
}: {
  to: string;
  email: ListingDecisionEmail;
  idempotencyKey: string;
  fetchImpl?: typeof fetch;
}): Promise<SendResult> {
  const recipient = (to || "").trim();
  // 12,026 of the imported rows carry an empty submitter address, so a blank
  // recipient is the normal case rather than an error.
  if (!recipient) return { sent: false, skipped: "no_recipient" };
  if (!EMAIL_RE.test(recipient)) return { sent: false, skipped: "invalid_recipient" };

  const sender = notificationSender();
  if (!sender.configured) return { sent: false, skipped: "not_configured" };

  try {
    const response = await fetchImpl(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: sender.from,
        to: [recipient],
        subject: listingDecisionSubject(email),
        text: listingDecisionText(email),
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      console.error("Listing decision email failed", { status: response.status, idempotencyKey });
      return { sent: false, error: `provider returned ${response.status}` };
    }
    return { sent: true };
  } catch (error) {
    console.error("Listing decision email failed", { error, idempotencyKey });
    return { sent: false, error: "request failed" };
  }
}
