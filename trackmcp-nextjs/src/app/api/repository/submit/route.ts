import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import {
  describeSubmissionSource,
  isInternalSubmitterEmail,
  notifyBrevoOwnerSubmission,
  syncBrevoRepositorySubmission,
} from "@/lib/brevo";
import { getSupabaseAdmin } from "@/lib/repository/supabase";
import { formatMcpName, toolSlug } from "@/lib/repository/types";
import { SITE_URL } from "@/lib/seo";
import { normalizeSubmissionAttribution } from "@/lib/submission-attribution";
import { withdrawalToken } from "@/lib/repository/withdrawal";

/* Validate a GitHub repo URL, fetch its metadata (server-side, optional token),
   and insert it into the mcp_tools table with status "pending". */

const BANNED = [
  "https://github.com/punkpeye/awesome-mcp-servers",
  "https://github.com/habitoai/awesome-mcp-servers",
];

const URL_RE = /^https?:\/\/(www\.)?github\.com\/[\w-]+\/[\w.-]+\/?$/;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_SUBMISSION_BODY_BYTES = 8192;

export async function POST(req: Request) {
  let url = "";
  let email = "";
  let wantsFeatured = false;
  let submissionAttribution: unknown = null;
  let requestedSubmissionEventId = "";
  try {
    const raw = await req.arrayBuffer();
    if (raw.byteLength > MAX_SUBMISSION_BODY_BYTES) return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
    const body: unknown = JSON.parse(new TextDecoder().decode(raw));
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    const input = body as Record<string, unknown>;
    url = (typeof input.url === "string" ? input.url : "").trim();
    email = (typeof input.email === "string" ? input.email : "").trim();
    wantsFeatured = input.wantsFeatured === true;
    submissionAttribution = input.submission_attribution;
    requestedSubmissionEventId = typeof input.submission_event_id === "string" ? input.submission_event_id : "";
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!URL_RE.test(url)) {
    return NextResponse.json({ error: "Please enter a valid GitHub repository URL." }, { status: 400 });
  }
  if (email && !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  const normalized = url.replace(/\/$/, "").toLowerCase();
  if (BANNED.some((b) => b.toLowerCase() === normalized)) {
    return NextResponse.json({ error: "This repository cannot be submitted." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "The submission service is not configured yet." }, { status: 503 });
  }

  const parts = url.replace(/\/$/, "").split("/");
  const owner = parts[parts.length - 2];
  const repo = parts[parts.length - 1];

  const headers: HeadersInit = { Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `token ${process.env.GITHUB_TOKEN}`;

  let ghRes: Response;
  try {
    ghRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
  } catch (error) {
    console.error("GitHub repository lookup failed", { owner, repo, error });
    return NextResponse.json({ error: "Could not reach GitHub. Please try again." }, { status: 502 });
  }
  if (!ghRes.ok) {
    console.error("GitHub repository lookup returned an error", { owner, repo, status: ghRes.status });
    return NextResponse.json(
      { error: ghRes.status === 404 ? "Repository not found on GitHub." : "GitHub could not verify this repository." },
      { status: ghRes.status === 404 ? 404 : 502 },
    );
  }
  const repoData = await ghRes.json();
  const canonicalSlug = toolSlug(url, repoData.name);
  const trackmcpUrl = `${SITE_URL}/tool/${encodeURIComponent(canonicalSlug)}`;
  const submittedAt = new Date().toISOString();
  const attribution = normalizeSubmissionAttribution(submissionAttribution as Record<string, unknown> | null, submittedAt, requestedSubmissionEventId);

  let error: { code?: string; message?: string; details?: string } | null = null;
  let insertedId = "";
  try {
    // Ask for the new row's id back: the confirmation screen needs it to issue
    // a withdrawal for exactly this listing and nothing else.
    const inserted = await supabase.from("mcp_tools").insert({
      github_url: url,
      repo_name: repoData.name,
      description: repoData.description,
      stars: repoData.stargazers_count,
      language: repoData.language,
      topics: repoData.topics,
      last_updated: repoData.updated_at,
      status: "pending",
      submitter_email: email || null,
      wants_featured: wantsFeatured,
      submission_attribution: attribution,
    }).select("id").maybeSingle();
    error = inserted.error;
    insertedId = typeof inserted.data?.id === "string" ? inserted.data.id : "";
  } catch (insertError) {
    console.error("MCP submission insert failed", { url, error: insertError });
    return NextResponse.json({ error: "Could not save the submission." }, { status: 500 });
  }

  if (error) {
    console.error("MCP submission insert returned an error", { url, ...error });
    if (error.code === "23505") {
      // A duplicate is not a dead end: tell the submitter what state the
      // existing listing is in and, when it is live, where to find it.
      const { data: existing } = await supabase
        .from("mcp_tools")
        .select("status")
        .eq("github_url", url)
        .maybeSingle();
      const status = typeof existing?.status === "string" ? existing.status : "";
      // Pending and approved rows are both public, so both point at the page.
      if (status === "approved" || status === "pending") {
        return NextResponse.json(
          {
            error: "This tool is already in the directory.",
            listing_url: trackmcpUrl,
          },
          { status: 409 },
        );
      }
      return NextResponse.json(
        {
          error: "This tool was submitted before and is not listed right now. Email support@trackmcp.com if you think that is a mistake.",
        },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Could not save the submission." }, { status: 500 });
  }

  // The owner notification belongs to the server path: it used to be a Web3Forms
  // POST from the submitter's browser, so it was lost whenever no browser ran
  // (direct API submissions) or the request was blocked, rate-limited or
  // cancelled. Both Brevo relays are best-effort: an outage must never undo a
  // saved listing.

  //
  // A submission from one of our own addresses is our automation or a test. It
  // is not news to the owner and it is not a real person waiting on a
  // confirmation, so neither relay runs and his inbox stays quiet. Every other
  // address still produces both exactly as before.
  const internalSubmitter = isInternalSubmitterEmail(email);
  if (internalSubmitter) {
    // Logged so the skip is checkable from the app logs rather than inferred
    // from an inbox.
    console.info("Internal submitter: owner notification and submitter confirmation skipped", {
      mcpName: formatMcpName(repoData.name),
    });
  } else {
    await notifyBrevoOwnerSubmission({
      githubUrl: url,
      mcpName: formatMcpName(repoData.name),
      trackmcpUrl,
      submitterEmail: email || null,
      discoverySource: describeSubmissionSource({
        selfReportedSource: attribution.self_reported_source,
        selfReportedDetail: attribution.self_reported_detail,
        utmSource: attribution.utm_source,
        referrerHostname: attribution.referrer_hostname,
      }),
      submittedAt: attribution.submitted_at,
    });
  }

  if (email && !internalSubmitter) {
    await syncBrevoRepositorySubmission({
      email,
      githubUrl: url,
      mcpName: formatMcpName(repoData.name),
      trackmcpUrl,
    });
  }

  // The submitter opens this page the moment they are told it is live. Render
  // it now and drop any cached miss for the path, instead of letting them find
  // out what the directory thought of the slug a moment earlier.
  revalidatePath(`/tool/${encodeURIComponent(canonicalSlug)}`, "page");
  // Next 16 requires a cache-life profile; zero expires the tagged entries now,
  // so the new row is in the directory and its counts on the next request.
  revalidateTag("repository-tools", { expire: 0 });
  revalidatePath("/new", "page");
  revalidatePath("/repository", "page");
  // Keep the machine-readable directory index in sync with accepted
  // submissions instead of waiting for its hourly ISR window to expire.
  revalidatePath("/tool-sitemap.xml");
  revalidatePath("/tool-sitemap/[shard]", "page");
  return NextResponse.json({ ok: true, repo_name: repoData.name, stars: repoData.stargazers_count, listing_url: trackmcpUrl, submission_event_id: attribution.submission_event_id, submitted_at: submittedAt, listing_id: insertedId || null, withdrawal_token: insertedId ? withdrawalToken(insertedId) : null });
}
