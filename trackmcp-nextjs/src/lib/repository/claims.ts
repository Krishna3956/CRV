import { getSupabaseAdmin } from "@/lib/repository/supabase";
import { githubPathFromToolSlug } from "@/lib/repository/types";

/* Ownership claims for directory listings.

   A listing is claimed by the person who proves they control the repository.
   The proof we accept first is the cheapest one for the owner: they sign in
   with GitHub and the login matches the repository owner. An organisation
   repository, or an owner whose GitHub login is not the one they signed in
   with, falls back to a file they commit to the repository, which is proof
   nobody else can produce.

   Reads go through the service client on purpose. Claim state is owner data,
   not directory data, and the directory tables are readable by anon. */

export type ClaimMethod = "github_owner" | "submitter_email" | "repo_file";

export type ClaimRecord = {
  id: string;
  repoName: string | null;
  githubUrl: string;
  claimedAt: string | null;
  claimedBy: string | null;
  claimMethod: string | null;
  submitterEmail: string | null;
};

export type ClaimState = {
  toolId: string;
  repoName: string;
  githubUrl: string;
  repoOwner: string;
  claimed: boolean;
  claimedByMe: boolean;
  claimedAt: string | null;
  claimMethod: string | null;
};

const CLAIM_COLUMNS = "id, repo_name, github_url, claimed_at, claimed_by, claim_method, submitter_email";

/** GitHub login carried in the Supabase session for a GitHub sign-in. */
export function githubLoginFromMetadata(metadata: unknown): string {
  if (!metadata || typeof metadata !== "object") return "";
  const record = metadata as Record<string, unknown>;
  for (const key of ["user_name", "preferred_username", "nick_name", "login"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim().toLowerCase();
  }
  return "";
}

/** The claim code an owner can commit to their repository when the login does not match. */
export function claimCodeFor(toolId: string, userId: string): string {
  const seed = `${toolId}:${userId}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `trackmcp-claim-${(hash >>> 0).toString(36)}`;
}

export async function findToolForClaim(slug: string): Promise<ClaimRecord | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const path = githubPathFromToolSlug(slug);
  if (!path) return null;
  const githubUrl = `https://github.com/${path.owner}/${path.repo}`;
  const escaped = githubUrl.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
  const { data, error } = await admin
    .from("mcp_tools")
    .select(CLAIM_COLUMNS)
    .ilike("github_url", escaped)
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return data as ClaimRecord;
}

export async function getClaimState(slug: string, userId?: string | null): Promise<ClaimState | null> {
  const tool = await findToolForClaim(slug);
  if (!tool) return null;
  const path = githubPathFromToolSlug(slug);
  return {
    toolId: tool.id,
    repoName: tool.repoName ?? (path ? `${path.owner}/${path.repo}` : slug),
    githubUrl: tool.githubUrl,
    repoOwner: path ? path.owner : "",
    claimed: Boolean(tool.claimedAt),
    claimedByMe: Boolean(userId && tool.claimedBy === userId),
    claimedAt: tool.claimedAt,
    claimMethod: tool.claimMethod,
  };
}

/** Reads the proof file from the repository's default branch. */
export async function repoFileProvesClaim(
  owner: string,
  repo: string,
  code: string,
): Promise<boolean> {
  const headers: HeadersInit = { Accept: "application/vnd.github.raw" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `token ${process.env.GITHUB_TOKEN}`;
  try {
    const response = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/.trackmcp/claim.txt`,
      { headers, signal: AbortSignal.timeout(5000), cache: "no-store" },
    );
    if (!response.ok) return false;
    const body = (await response.text()).trim();
    return body.includes(code);
  } catch {
    return false;
  }
}

export type ClaimResult =
  | { ok: true; method: ClaimMethod }
  | { ok: false; reason: "not_found" | "already_claimed" | "proof_required" | "not_configured" };

export async function claimTool(input: {
  slug: string;
  userId: string;
  githubLogin: string;
  email: string | null;
  code: string;
}): Promise<ClaimResult> {
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: false, reason: "not_configured" };

  const tool = await findToolForClaim(input.slug);
  if (!tool) return { ok: false, reason: "not_found" };
  if (tool.claimedAt && tool.claimedBy !== input.userId) return { ok: false, reason: "already_claimed" };

  const path = githubPathFromToolSlug(input.slug);
  if (!path) return { ok: false, reason: "not_found" };

  let method: ClaimMethod | null = null;
  if (input.githubLogin && input.githubLogin === path.owner.toLowerCase()) {
    method = "github_owner";
  } else if (
    input.email &&
    tool.submitterEmail &&
    input.email.trim().toLowerCase() === tool.submitterEmail.trim().toLowerCase()
  ) {
    method = "submitter_email";
  } else if (await repoFileProvesClaim(path.owner, path.repo, input.code)) {
    method = "repo_file";
  }
  if (!method) return { ok: false, reason: "proof_required" };

  const claimedAt = new Date().toISOString();
  const { error: updateError } = await admin
    .from("mcp_tools")
    .update({
      claimed_by: input.userId,
      claimed_at: claimedAt,
      claim_method: method,
      claim_github_login: input.githubLogin || null,
    })
    .eq("id", tool.id);
  if (updateError) return { ok: false, reason: "not_configured" };

  await admin.from("mcp_tool_claims").insert({
    tool_id: tool.id,
    user_id: input.userId,
    method,
    github_login: input.githubLogin || null,
    evidence: { slug: input.slug, repo: `${path.owner}/${path.repo}` },
  });

  return { ok: true, method };
}

/** Badge snippet an owner pastes into their README. This is the backlink. */
export function badgeSnippet(slug: string, repoName: string): string {
  const badge = `https://trackmcp.com/badge/${encodeURIComponent(slug)}.svg`;
  const page = `https://trackmcp.com/tool/${encodeURIComponent(slug)}`;
  return `[![TrackMCP usage badge](${badge})](${page} "${repoName} on TrackMCP")`;
}
