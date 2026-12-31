import { getSupabaseAdmin } from "@/lib/repository/supabase";
import { githubPathFromToolSlug } from "@/lib/repository/types";

/* Ownership claims for directory listings.

   Two proofs are accepted. The cheap one is signing in with the GitHub account
   that owns the repository. The other is a line the owner commits to the
   repository, which covers organisation repositories and owners whose login is
   not the one they signed in with.

   The submission email is deliberately not a proof. mcp_tools is readable with
   the anon key and carries submitter_email, so anyone can read which address
   submitted which listing; treating that address as proof would let anyone
   claim anything.

   Reads go through the service client: mcp_tool_claims is owner data and is
   not readable with the public key. */

export type ClaimMethod = "github_owner" | "repo_file";

type ClaimRow = {
  id: string;
  repo_name: string | null;
  github_url: string;
  claimed_at: string | null;
  claim_method: string | null;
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

const CLAIM_COLUMNS = "id, repo_name, github_url, claimed_at, claim_method";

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

/** The code an owner commits to their repository when the login does not match. */
export function claimCodeFor(toolId: string, userId: string): string {
  const seed = `${toolId}:${userId}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `trackmcp-claim-${(hash >>> 0).toString(36)}`;
}

export async function findToolForClaim(slug: string): Promise<ClaimRow | null> {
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
  return data as ClaimRow;
}

export async function getClaimState(slug: string, userId?: string | null): Promise<ClaimState | null> {
  const admin = getSupabaseAdmin();
  const tool = await findToolForClaim(slug);
  if (!tool) return null;
  const path = githubPathFromToolSlug(slug);

  let claimedByMe = false;
  if (admin && userId) {
    const { data } = await admin
      .from("mcp_tool_claims")
      .select("user_id")
      .eq("tool_id", tool.id)
      .eq("user_id", userId)
      .maybeSingle();
    claimedByMe = Boolean(data);
  }

  return {
    toolId: tool.id,
    repoName: tool.repo_name ?? (path ? `${path.owner}/${path.repo}` : slug),
    githubUrl: tool.github_url,
    repoOwner: path ? path.owner : "",
    claimed: Boolean(tool.claimed_at),
    claimedByMe,
    claimedAt: tool.claimed_at,
    claimMethod: tool.claim_method,
  };
}

/** Reads the proof file from the repository's default branch. */
export async function repoFileProvesClaim(owner: string, repo: string, code: string): Promise<boolean> {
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
  code: string;
}): Promise<ClaimResult> {
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: false, reason: "not_configured" };

  const tool = await findToolForClaim(input.slug);
  if (!tool) return { ok: false, reason: "not_found" };
  if (tool.claimed_at) return { ok: false, reason: "already_claimed" };

  const path = githubPathFromToolSlug(input.slug);
  if (!path) return { ok: false, reason: "not_found" };

  let method: ClaimMethod | null = null;
  if (input.githubLogin && input.githubLogin === path.owner.toLowerCase()) {
    method = "github_owner";
  } else if (await repoFileProvesClaim(path.owner, path.repo, input.code)) {
    method = "repo_file";
  }
  if (!method) return { ok: false, reason: "proof_required" };

  // The claim row is written first. Its unique index on tool_id is what makes
  // first-claim-wins real: two people pressing the button at the same moment
  // cannot both insert, so the listing cannot end up with two owners.
  const { error: insertError } = await admin.from("mcp_tool_claims").insert({
    tool_id: tool.id,
    user_id: input.userId,
    method,
    github_login: input.githubLogin || null,
    evidence: { slug: input.slug, repo: `${path.owner}/${path.repo}` },
  });
  if (insertError) {
    const conflict = insertError.code === "23505" || /duplicate key|unique/i.test(insertError.message);
    return { ok: false, reason: conflict ? "already_claimed" : "not_configured" };
  }

  const { error: updateError } = await admin
    .from("mcp_tools")
    .update({
      claimed_at: new Date().toISOString(),
      claim_method: method,
      // The public page shows who claimed it. The login is the only identity
      // that leaves the private claim row: no address, no account id, and
      // nothing at all when the claim has no GitHub login behind it.
      claimed_by_login: input.githubLogin ? input.githubLogin.toLowerCase() : null,
    })
    .eq("id", tool.id)
    .is("claimed_at", null);
  if (updateError) return { ok: false, reason: "not_configured" };

  return { ok: true, method };
}

/** Badge snippet an owner pastes into their README. This is the backlink. */
export function badgeSnippet(slug: string, repoName: string): string {
  const badge = `https://trackmcp.com/badge/${encodeURIComponent(slug)}.svg`;
  const page = `https://trackmcp.com/tool/${encodeURIComponent(slug)}`;
  return `[![TrackMCP usage badge](${badge})](${page} "${repoName} on TrackMCP")`;
}
