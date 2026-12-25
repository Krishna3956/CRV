import { revalidatePath, revalidateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { githubPathFromToolSlug, toolSlug } from "./types";

/* Taking a listing out of the directory.

   A listing is never deleted. It is moved to status "archived", which every
   public surface already excludes: the directory browse/search/count queries,
   the /tool/<slug> lookup and the tool sitemap all read approved + pending
   only. So one status change is what makes the public page 404, drops the row
   from the directory and takes its URL out of the sitemap, and the audit row
   that records it can keep pointing at a row that still exists.

   Both the operator route (owner removing any listing) and the submitter route
   (withdrawing your own) go through archiveListing, so the status change, the
   audit line and the cache purge can never drift apart. */

export const LISTING_FIELDS =
  "id, repo_name, description, github_url, stars, language, topics, category, meta_description, status, created_at, updated_at";

export type ListingRow = {
  id: string;
  repo_name: string | null;
  description: string | null;
  github_url: string;
  stars: number | null;
  language: string | null;
  topics: string[] | null;
  category: string | null;
  meta_description: string | null;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
};

const SNAPSHOT_FIELDS = [
  "id",
  "repo_name",
  "description",
  "github_url",
  "stars",
  "language",
  "topics",
  "category",
  "meta_description",
  "status",
  "created_at",
  "updated_at",
] as const;

export function listingSnapshot(row: Partial<ListingRow>): Record<string, unknown> {
  return Object.fromEntries(SNAPSHOT_FIELDS.map((key) => [key, row[key] ?? null]));
}

export function listingSlug(row: Pick<ListingRow, "github_url" | "repo_name">): string {
  return toolSlug(row.github_url, row.repo_name || "tool");
}

function escapeLike(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

/* Resolve a slug the way the public page does: canonical "owner--repo" first,
   then the legacy bare repo name, and only among rows a visitor can currently
   reach. Archived rows are deliberately invisible here, so removing something
   twice reads as "not found" rather than archiving a different row that
   happens to share the repo name. */
export async function findListingBySlug(admin: SupabaseClient, rawSlug: string): Promise<ListingRow | null> {
  const decoded = decodeURIComponent(rawSlug).trim();
  if (!decoded) return null;

  let githubPath: { owner: string; repo: string } | null = null;
  try {
    githubPath = githubPathFromToolSlug(decoded);
  } catch {
    githubPath = null;
  }

  if (githubPath) {
    const githubUrl = `https://github.com/${githubPath.owner}/${githubPath.repo}`;
    const result = await admin
      .from("mcp_tools")
      .select(LISTING_FIELDS)
      .in("status", ["approved", "pending"])
      .ilike("github_url", escapeLike(githubUrl))
      .limit(1)
      .maybeSingle();
    if (result.error) throw new Error("listing lookup failed");
    if (result.data) return result.data as ListingRow;
  }

  const repoName = githubPath ? githubPath.repo : decoded;
  const result = await admin
    .from("mcp_tools")
    .select(LISTING_FIELDS)
    .in("status", ["approved", "pending"])
    .ilike("repo_name", escapeLike(repoName))
    .order("stars", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (result.error) throw new Error("listing lookup failed");
  return (result.data as ListingRow) || null;
}

/* Everything a visitor can reach is cached somewhere: the tool row for six
   hours, the catalog summary and sitemap catalog for five minutes, and the
   /tool/<slug> page itself. Removing a listing has to clear all of them in the
   same request, or the "removed" page keeps serving from cache. */
export function revalidateRemovedListing(row: Pick<ListingRow, "github_url" | "repo_name">) {
  revalidatePath(`/tool/${encodeURIComponent(listingSlug(row))}`, "page");
  revalidatePath("/tool/[name]", "page");
  revalidatePath("/repository", "page");
  revalidatePath("/new", "page");
  revalidatePath("/tool-sitemap.xml");
  revalidatePath("/tool-sitemap/[shard]", "page");
  revalidateTag("repository-tools", { expire: 0 });
  revalidateTag("repository-sitemap", { expire: 0 });
}

export type ArchiveOutcome =
  | { ok: true; row: ListingRow }
  | { ok: false; status: number; error: string };

/* Archive one row and record who did it, when and what changed.

   The update is guarded by the row's updated_at so two operators cannot both
   "remove" a listing that changed in between. The audit line is written after
   the status change; if the audit cannot be written the status change is
   rolled back, because a removal nobody can account for is worse than one that
   has to be retried. */
export async function archiveListing(
  admin: SupabaseClient,
  row: ListingRow,
  { actor, action, reason }: { actor: string; action: string; reason: string },
): Promise<ArchiveOutcome> {
  const archivedAt = new Date().toISOString();
  const { data: updated, error: updateError } = await admin
    .from("mcp_tools")
    .update({ status: "archived", updated_at: archivedAt })
    .eq("id", row.id)
    .eq("updated_at", row.updated_at)
    .select(LISTING_FIELDS)
    .maybeSingle();
  if (updateError) {
    console.error("Listing takedown failed", updateError);
    return { ok: false, status: 500, error: "Could not remove the listing." };
  }
  if (!updated) {
    return { ok: false, status: 409, error: "The listing changed while it was being removed. Reload and try again." };
  }

  const { error: auditError } = await admin.from("mcp_tool_listing_audits").insert({
    tool_id: row.id,
    actor,
    action,
    reason,
    before_data: listingSnapshot(row),
    after_data: listingSnapshot(updated as ListingRow),
  });
  if (auditError) {
    const { error: rollbackError } = await admin
      .from("mcp_tools")
      .update({ status: row.status, updated_at: row.updated_at })
      .eq("id", row.id)
      .eq("updated_at", archivedAt);
    if (rollbackError) {
      console.error("Listing audit failed and rollback could not be confirmed", rollbackError);
      return { ok: false, status: 500, error: "The listing needs manual review because its audit line could not be recorded." };
    }
    console.error("Listing audit failed; takedown rolled back", auditError);
    return { ok: false, status: 500, error: "Could not record the audit line, so the listing was left in place." };
  }

  revalidateRemovedListing(updated as ListingRow);
  return { ok: true, row: updated as ListingRow };
}
