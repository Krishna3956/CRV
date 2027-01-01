type BrevoOwnerNotification = {
  githubUrl: string;
  mcpName: string;
  trackmcpUrl: string;
  submitterEmail?: string | null;
  discoverySource?: string | null;
  submittedAt?: string | null;
};

/*
 * The owner notification is the only place the submitter's details reach the
 * inbox, and its Reply-To still points at the owner, so the body has to carry
 * them. Every value here is either real or plainly absent: a fallback such as
 * "direct_unknown" is never printed as if it were something the submitter
 * said.
 */
export function describeSubmissionSource({
  selfReportedSource,
  selfReportedDetail,
  utmSource,
  referrerHostname,
}: {
  selfReportedSource?: string | null;
  selfReportedDetail?: string | null;
  utmSource?: string | null;
  referrerHostname?: string | null;
}): string {
  const self = selfReportedSource?.trim();
  if (self) {
    const detail = selfReportedDetail?.trim();
    return detail ? `${self} (${detail})` : self;
  }
  const campaign = utmSource?.trim();
  if (campaign) return `campaign: ${campaign}`;
  const referrer = referrerHostname?.trim();
  if (referrer) return referrer;
  return "not recorded";
}

/*
 * "27 Dec 2026, 2:53 PM" in IST. The template supplies the single IST label,
 * so the value carries no timezone of its own.
 */
export function formatIstTimestamp(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
    .format(date)
    .replace(/^0/, "")
    .toUpperCase();
  return `${day}, ${time}`;
}

type BrevoRepositorySubmission = {
  email: string;
  githubUrl: string;
  mcpName: string;
  trackmcpUrl: string;
};

type BrevoSyncResult = {
  configured: boolean;
  ok: boolean;
};

const DEFAULT_BREVO_SUBMIT_FORM_URL =
  "https://de655c2f.sibforms.com/serve/MUIFAJdzHj7M_tGicRfTcQuCoQG6Lc8qilLJoYaxtrQFPDds3yiPDg7s4YGcemiFwf4Z14dSQT_i8NwmrkjZAPGvskN1HNmzzMVgTL19hWL5EJgVbn2WOwB41vWpcC9L9MBONm2XsIfl1Rk9BoSb83nuP5WGzquyrUChpiZd6YWzjXjcuJwam48UoHWUjN1oDe5rHjYPgB-igvPztg==";

/*
 * Relays an accepted repository submission to the Brevo-hosted form. The form
 * URL is deliberately server-only: the customer-facing submission UI remains
 * the TrackMCP form and all existing Supabase/Web3Forms behavior is preserved.
 *
 * BREVO_SUBMIT_FORM_URL can override the built-in `action` URL from the Brevo
 * form embed. Brevo must have the GITHUB_REPO_URL, MCP_NAME, and TRACKMCP_URL
 * contact attributes and the desired post-submission automation configured.
 */
export async function syncBrevoRepositorySubmission({
  email,
  githubUrl,
  mcpName,
  trackmcpUrl,
}: BrevoRepositorySubmission): Promise<BrevoSyncResult> {
  const endpoint = process.env.BREVO_SUBMIT_FORM_URL || DEFAULT_BREVO_SUBMIT_FORM_URL;

  try {
    const form = new URLSearchParams({
      EMAIL: email,
      GITHUB_REPO_URL: githubUrl,
      MCP_NAME: mcpName,
      TRACKMCP_URL: trackmcpUrl,
      email_address_check: "",
      locale: "en",
      html_type: "simple",
    });
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(5_000),
    });

    if (!response.ok) {
      console.error("Brevo repository submission sync failed", { status: response.status });
    }
    return { configured: true, ok: response.ok };
  } catch (error) {
    console.error("Brevo repository submission sync failed", { error });
    return { configured: true, ok: false };
  }
}

/*
 * Addresses at our own domain. A submission from one of them is the team's own
 * automation or a test, and it must not add another copy of itself to the
 * owner's inbox. Anything else, including a malformed or empty address, is a
 * real submitter as far as this check is concerned, so the notification keeps
 * working exactly as before for them.
 */
const OWNER_DOMAINS = ["trackmcp.com"];

export function isInternalSubmitterEmail(email: string | null | undefined): boolean {
  const value = (email ?? "").trim().toLowerCase();
  const at = value.lastIndexOf("@");
  if (at < 1 || at === value.length - 1) return false;
  const domain = value.slice(at + 1);
  return OWNER_DOMAINS.some((owner) => domain === owner || domain.endsWith(`.${owner}`));
}

const DEFAULT_BREVO_OWNER_NOTIFY_FORM_URL =
  "https://de655c2f.sibforms.com/serve/MUIFAIypc7LqaXIW9Y3ajeshIarF9OZEPks4u97SZxDUpq9AyKB1pVal5Nxi2kTjuFu_WxSJ5NF0bIqgiGTvtv2aa2_EdMuO-hsAyazT_9ZMQli2MvMrWuJdg7FHJgV2sYI9bZ9qRCvBtiuL4FXf5CEfgbVjAesruaYzznpEGbfAwpgG9dAUPt-56DEgWdD6iQfkn73O163aOdp1WA==";

/*
 * Relays a saved submission to the Brevo form whose confirmation email goes to
 * the TrackMCP inbox, so the owner notification happens on the server.
 *
 * It used to be a Web3Forms POST from the submitter's browser, which is why
 * submissions made without a browser (direct API calls) and submissions whose
 * browser request was blocked, rate-limited or cancelled never produced an
 * email. Web3Forms refuses server-side posts on the free plan, so the relay
 * uses the same Brevo hosted-form path that already sends the submitter email.
 */
export async function notifyBrevoOwnerSubmission({
  githubUrl,
  mcpName,
  trackmcpUrl,
  submitterEmail,
  discoverySource,
  submittedAt,
}: BrevoOwnerNotification): Promise<{ ok: boolean }> {
  // Rows we create ourselves are skipped one level up, by the internal-submitter
  // check in the submit route, which knows the submitter's address. A global
  // switch cannot make that distinction: it silenced every submission, so a
  // real outside submitter stopped reaching the owner on 31 Dec 2026 while the
  // route still looked healthy.
  const endpoint = process.env.BREVO_OWNER_NOTIFY_FORM_URL || DEFAULT_BREVO_OWNER_NOTIFY_FORM_URL;

  try {
    const form = new URLSearchParams({
      EMAIL: "krishna@trackmcp.com",
      GITHUB_REPO_URL: githubUrl,
      MCP_NAME: mcpName,
      TRACKMCP_URL: trackmcpUrl,
      SUBMITTER_EMAIL: submitterEmail?.trim() || "not provided",
      SUBMISSION_SOURCE: discoverySource?.trim() || "not recorded",
      SUBMITTED_AT: formatIstTimestamp(submittedAt),
      email_address_check: "",
      locale: "en",
      html_type: "simple",
    });
    const response = await fetch(endpoint, {
      method: "POST",
      // Brevo answers 200 to a bare server-side POST but drops the submission:
      // no row, no email. It only accepts the post when it looks like the form's
      // own browser request, so the headers below are part of the contract.
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json, text/javascript, */*; q=0.01",
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      },
      body: form,
      signal: AbortSignal.timeout(5_000),
    });

    // A 200 with success:false is Brevo rejecting the post; log it instead of
    // letting the notification disappear quietly.
    const payload = (await response.json().catch(() => ({}))) as { success?: boolean };
    const ok = response.ok && payload.success !== false;
    if (!ok) {
      console.error("Brevo owner notification failed", { status: response.status, mcpName });
    } else {
      // The relay is the only place the owner hears about a submission, so the
      // success is logged too: that line is what makes "the notification went
      // out" checkable from the app logs.
      console.info("Brevo owner notification relayed", { mcpName });
    }
    return { ok };
  } catch (error) {
    console.error("Brevo owner notification failed", { error, mcpName });
    return { ok: false };
  }
}
