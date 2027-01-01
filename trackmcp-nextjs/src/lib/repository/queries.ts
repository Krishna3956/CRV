import { listingIsIndexable } from "@/lib/repository/sitemap-eligibility";
import { getSupabase } from "./supabase";
import { isBlocked } from "./blocked";
import { githubPathFromToolSlug, inferCategory, normalizeCategory, toolSlug } from "./types";
import type { McpTool } from "./types";
import { unstable_cache, unstable_noStore } from "next/cache";

/* Drop repos that are blocked from the directory (404/invalid/banned). */
function keep(tools: McpTool[]): McpTool[] {
  return tools.filter((t) => !isBlocked(t.repo_name, { status: t.status }));
}

function withDisplayCategory(tool: McpTool): McpTool {
  return { ...tool, category: inferCategory(tool) };
}

function withDisplayCategories(tools: McpTool[]): McpTool[] {
  return tools.map(withDisplayCategory);
}

/* Server-side queries for the MCP directory (ported from the live site's
   db-queries). All read approved + pending tools. Safe when Supabase is not
   configured (return empty / 0). */

const FIELDS =
  "id, repo_name, description, stars, github_url, language, topics, category, last_updated, status, created_at, claimed_at, claim_method, claimed_by_login";

/* The number the whole site quotes, and how it splits across categories.

   Every directory surface used to compute its own total: the repository page
   counted rows, the category tiles counted rows a build ago, the category
   pages counted the page they rendered (so a 300-row page said "300"), and the
   sitemap counted distinct /tool/<slug> URLs. Three different numbers on one
   site is the result. This is the one view they all read.

   It counts the pages a visitor can actually reach: blocked repositories are
   dropped, and rows that resolve to the same /tool/<slug> URL are counted
   once, with the same ordering the sitemap uses so the winner is the same row. */
export type CatalogSummary = { total: number; counts: Record<string, number> };

const getCachedCatalogSummary = unstable_cache(
  async (): Promise<CatalogSummary | null> => {
    const supabase = getSupabase();
    if (!supabase) return null;
    const counts: Record<string, number> = {};
    const seen = new Set<string>();
    const batch = 1000;
    const maxRows = 50_000;
    for (let offset = 0; offset < maxRows; offset += batch) {
      const { data, error } = await supabase
        .from("mcp_tools")
        .select("id, category, repo_name, github_url, description, topics, language, status")
        .in("status", ["approved", "pending"])
        .order("stars", { ascending: false, nullsFirst: false })
        .order("id", { ascending: true })
        .range(offset, offset + batch - 1);
      // A partial read must never be published as the site's total.
      if (error || !data) return null;
      for (const row of data as {
        id: string;
        category: string | null;
        repo_name: string | null;
        github_url: string;
        description: string | null;
        topics: string[] | null;
        language: string | null;
        status: string | null;
      }[]) {
        if (!row.repo_name || isBlocked(row.repo_name, { status: row.status })) continue;
        const slug = toolSlug(row.github_url, row.repo_name);
        if (seen.has(slug)) continue;
        seen.add(slug);
        const category = inferCategory(row);
        counts[category] = (counts[category] || 0) + 1;
      }
      if (data.length < batch) break;
    }
    return { total: seen.size, counts };
  },
  ["repository-catalog-summary"],
  { revalidate: 300, tags: ["repository-tools", "repository-sitemap"] },
);

export async function getCatalogSummary(): Promise<CatalogSummary | null> {
  return getCachedCatalogSummary();
}

export async function getToolCount(): Promise<number> {
  const summary = await getCachedCatalogSummary();
  return summary?.total ?? 0;
}

/** Strict count for sitemap generation: null means the catalog could not be read. */
export async function getToolCountStrict(): Promise<number | null> {
  const summary = await getCachedCatalogSummary();
  return summary?.total ?? null;
}

/* How many rows the directory page ships for first paint and SEO. Browse
   paging starts from here, so the client and the server agree on the offset. */
export const BROWSE_INITIAL_SIZE = 300;

/* The popularity snapshot, cached: every cold /tool/<slug> render used to read
   this 300-row page again for its "related tools" strip, which made a single
   uncached tool page cost two catalog queries on a 1 vCPU instance. */
const getCachedTopTools = unstable_cache(
  async (limit: number): Promise<McpTool[]> => {
    const supabase = getSupabase();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("mcp_tools")
      .select(FIELDS)
      .in("status", ["approved", "pending"])
      .order("stars", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .limit(limit);
    if (error) throw new Error("repository top tools failed");
    return withDisplayCategories(keep((data as McpTool[]) || []));
  },
  ["repository-top-tools"],
  { revalidate: 300, tags: ["repository-tools"] },
);

export async function getTopTools(limit = 300): Promise<McpTool[]> {
  return getCachedTopTools(limit);
}

export type BrowsePage = { items: McpTool[]; nextOffset: number; exhausted: boolean };

/** One page of the unfiltered directory, in popularity order. */
export async function getBrowseToolsPage(offset = 0, limit = 60): Promise<BrowsePage> {
  const supabase = getSupabase();
  if (!supabase || !Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1) {
    return { items: [], nextOffset: offset, exhausted: true };
  }
  const pageSize = Math.min(limit, 100);
  const { data, error } = await supabase
    .from("mcp_tools")
    .select(FIELDS)
    .in("status", ["approved", "pending"])
    .order("stars", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true })
    .range(offset, offset + pageSize - 1);
  if (error) throw new Error("repository browse failed");
  const rows = (data as McpTool[]) || [];
  return {
    items: withDisplayCategories(keep(rows)),
    // Blocked repositories and duplicate slugs are dropped above, so the next
    // page starts after every row this one read, not after the rows it kept.
    nextOffset: offset + rows.length,
    exhausted: rows.length < pageSize,
  };
}

export async function getNewestTools(limit = 60): Promise<McpTool[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data } = await supabase
    .from("mcp_tools")
    .select(FIELDS)
    .in("status", ["approved", "pending"])
    .order("created_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true })
    .limit(limit);
  return withDisplayCategories(keep((data as McpTool[]) || []));
}

/**
 * Every live listing that carries this bare repo name.
 *
 * A bare name is not an address: dozens of repositories are called
 * "filesystem", "server" or "mcp". The listing page uses this to show the
 * visitor the candidates instead of silently serving one owner's tool, and to
 * keep a plain 404 for a name that nothing carries.
 */
export async function findToolsByRepoName(name: string, limit = 12): Promise<McpTool[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const repoName = (name || "").trim();
  if (!repoName || isBlocked(repoName)) return [];
  // The visitor's text goes into an ILIKE pattern, so the wildcards have to be
  // escaped or "/tool/%" would list the whole directory.
  const escaped = repoName.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
  const { data, error } = await supabase
    .from("mcp_tools")
    .select(FIELDS)
    .in("status", ["approved", "pending"])
    .ilike("repo_name", escaped)
    .order("stars", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true })
    .limit(limit);
  if (error || !data) return [];
  return withDisplayCategories(keep(data as McpTool[]));
}

/* A miss is thrown rather than returned so the cache layer never keeps it. */
const TOOL_MISS = "repository tool not found";
class ToolNotFound extends Error {
  constructor(decoded: string) {
    super(TOOL_MISS);
    this.name = "ToolNotFound";
    this.cause = decoded;
  }
}

function isToolMiss(error: unknown): boolean {
  return error instanceof ToolNotFound || (error instanceof Error && error.message === TOOL_MISS);
}

/* A miss is not an answer worth keeping: caching one for six hours is what
   made a page that already existed 404 for one visitor and load for another
   (each App Runner instance kept its own copy). A backend error is not a miss
   either, so it throws and the route fails loudly instead of painting a 404. */
const getCachedToolRow = unstable_cache(
  async (decoded: string): Promise<McpTool> => {
    const supabase = getSupabase();
    if (!supabase) throw new Error("repository is not configured");

    let githubPath: { owner: string; repo: string } | null = null;
    try {
      githubPath = githubPathFromToolSlug(decoded);
    } catch {
      githubPath = null;
    }
    if (githubPath) {
      const githubUrl = `https://github.com/${githubPath.owner}/${githubPath.repo}`;
      const escapedPattern = githubUrl.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
      const result = await supabase
        .from("mcp_tools")
        .select(FIELDS)
        .in("status", ["approved", "pending"])
        .ilike("github_url", escapedPattern)
        .limit(1)
        .maybeSingle();
      if (result.error) throw new Error("repository tool lookup failed");
      if (result.data && !isBlocked((result.data as McpTool).repo_name, { status: (result.data as McpTool).status })) return result.data as McpTool;
    }

    // Legacy and short links: /tool/<repo_name> resolves to the row. The old
    // fallback compared the whole "owner--repo" slug against repo_name, so it
    // never matched.
    //
    // A bare name is only resolved when exactly one live listing carries it.
    // Several repositories share a name (there are "mcp-server" forks under
    // dozens of owners), and the first row by stars is not an answer to
    // "/tool/mcp-server": it silently served one owner's tool at another
    // owner's link. Ask for two rows and treat two as a miss, so the caller
    // 404s instead of guessing.
    const repoName = githubPath ? githubPath.repo : decoded;
    if (!isBlocked(repoName)) {
      const result = await supabase
        .from("mcp_tools")
        .select(FIELDS)
        .in("status", ["approved", "pending"])
        .ilike("repo_name", repoName)
        .order("stars", { ascending: false, nullsFirst: false })
        .limit(2);
      if (result.error) throw new Error("repository tool lookup failed");
      const rows = ((result.data as McpTool[] | null) || []).filter(
        (row) => !isBlocked(row.repo_name, { status: row.status }),
      );
      if (rows.length === 1) return rows[0];
    }

    throw new ToolNotFound(decoded);
  },
  ["repository-tool-by-name"],
  { revalidate: 21600, tags: ["repository-tools"] },
);

export async function getToolByName(name: string): Promise<McpTool | null> {
  if (!getSupabase()) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(name);
  } catch {
    return null;
  }
  if (/\.(md|txt)$/i.test(decoded) || ["LICENSE", "CONTRIBUTING", "README"].includes(decoded)) {
    return null;
  }
  try {
    return await getCachedToolRow(decoded);
  } catch (error) {
    if (isToolMiss(error)) return null;
    throw error;
  }
}

/**
 * Tools in one display category.
 *
 * This is the hottest read in the directory and it used to be the most
 * expensive: uncached, and scanning the whole catalog a thousand rows at a time
 * because the display category is derived at read time rather than stored. A
 * measured `/category/*` request took 11.8 to 18.3 seconds and pulled up to
 * 50,000 rows of full tool records into memory to return 300, which on a single
 * vCPU is both the slowest page on the site and the largest per-request
 * allocation we have.
 *
 * Two changes, neither of which alters what the page shows:
 *  - the result is cached for five minutes under the repository tags, like every
 *    other directory read, so repeat requests cost nothing;
 *  - the scan stops at a bounded number of rows, so one request cannot pull the
 *    whole catalog into memory.
 */
const CATEGORY_SCAN_MAX_ROWS = 20_000;

const getCachedToolsByCategory = unstable_cache(
  async (category: string, limit: number, offset: number): Promise<McpTool[]> => {
    const supabase = getSupabase();
    if (!supabase) return [];
    const requested = normalizeCategory(category);
    const requestedOffset = offset;
    const matches: McpTool[] = [];
    let skipped = 0;
    const batch = 1000;
    for (let cursor = 0; cursor < CATEGORY_SCAN_MAX_ROWS && matches.length < limit; cursor += batch) {
      const { data, error } = await supabase
        .from("mcp_tools")
        .select(FIELDS)
        .in("status", ["approved", "pending"])
        .order("stars", { ascending: false, nullsFirst: false })
        .order("id", { ascending: true })
        .range(cursor, cursor + batch - 1);
      if (error || !data || data.length === 0) break;
      const rows = withDisplayCategories(keep((data as McpTool[]) || []));
      for (const tool of rows) {
        if (tool.category !== requested) continue;
        if (skipped < requestedOffset) {
          skipped += 1;
          continue;
        }
        matches.push(tool);
        if (matches.length >= limit) break;
      }
      if (data.length < batch) break;
    }
    return matches.slice(0, limit);
  },
  ["repository-tools-by-category"],
  { revalidate: 300, tags: ["repository-tools"] },
);

export async function getToolsByCategory(category: string, limit = 300, offset = 0): Promise<McpTool[]> {
  if (!getSupabase() || !Number.isInteger(limit) || limit < 1 || !Number.isInteger(offset) || offset < 0) return [];
  return getCachedToolsByCategory(category, limit, offset);
}

export type ToolSearchResult = { items: McpTool[]; total: number };

const SEARCH_STATUSES = ["approved", "pending"];

/**
 * Directory search over the whole catalog.
 *
 * Two things used to keep this inside a popularity snapshot:
 *  - `github_url` was part of the match, and every row's github_url contains
 *    "github.com", so a term like "github" (or "com") matched the entire
 *    catalog and drowned the real matches.
 *  - only one popularity-ordered page was read, so broad terms were truncated
 *    and nothing could be paged past the first slice.
 *
 * Results are ranked in two tiers and paged with an offset: repositories whose
 * name matches come first (most starred first), then repositories that only
 * mention the term in their description. `total` is the catalog-wide match
 * count so the directory can say how many matches exist and page through all
 * of them.
 */
export async function searchToolsQuery(query: string, limit = 60, offset = 0): Promise<ToolSearchResult> {
  // Search must reflect a just-submitted row even when the repository page was
  // previously rendered from a cached snapshot.
  unstable_noStore();
  const supabase = getSupabase();
  const trimmed = query.trim();
  if (!supabase || !trimmed || !Number.isInteger(limit) || limit < 1 || !Number.isInteger(offset) || offset < 0) {
    return { items: [], total: 0 };
  }
  const pageSize = Math.min(limit, 100);
  const escapedQuery = trimmed.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
  const pattern = `%${escapedQuery}%`;

  // Counts first: they decide how a requested page splits between the two
  // tiers, and they are what the directory reports as the match total.
  const [nameCountResult, descriptionCountResult] = await Promise.all([
    supabase
      .from("mcp_tools")
      .select("id", { count: "exact", head: true })
      .in("status", SEARCH_STATUSES)
      .ilike("repo_name", pattern),
    supabase
      .from("mcp_tools")
      .select("id", { count: "exact", head: true })
      .in("status", SEARCH_STATUSES)
      .ilike("description", pattern)
      .not("repo_name", "ilike", pattern),
  ]);
  if (nameCountResult.error || descriptionCountResult.error) {
    // A backend error must never be returned as an empty page: the client cannot
    // tell "no matches" from "search failed", so a transient Supabase error used
    // to be painted as "No tools found" and a real tool looked absent.
    throw new Error("repository search failed");
  }
  const nameCount = nameCountResult.count || 0;
  const descriptionCount = descriptionCountResult.count || 0;

  const nameStart = Math.min(offset, nameCount);
  const nameSize = Math.max(0, Math.min(pageSize, nameCount - nameStart));
  const descriptionStart = Math.max(0, offset - nameCount);
  const descriptionSize = Math.max(0, Math.min(pageSize - nameSize, descriptionCount - descriptionStart));

  const emptyPage: { data: McpTool[]; error: null } = { data: [], error: null };
  const [namePage, descriptionPage] = await Promise.all([
    nameSize > 0
      ? supabase
          .from("mcp_tools")
          .select(FIELDS)
          .in("status", SEARCH_STATUSES)
          .ilike("repo_name", pattern)
          .order("stars", { ascending: false, nullsFirst: false })
          .order("id", { ascending: true })
          .range(nameStart, nameStart + nameSize - 1)
      : Promise.resolve(emptyPage),
    descriptionSize > 0
      ? supabase
          .from("mcp_tools")
          .select(FIELDS)
          .in("status", SEARCH_STATUSES)
          .ilike("description", pattern)
          .not("repo_name", "ilike", pattern)
          .order("stars", { ascending: false, nullsFirst: false })
          .order("id", { ascending: true })
          .range(descriptionStart, descriptionStart + descriptionSize - 1)
      : Promise.resolve(emptyPage),
  ]);
  const merged = new Map<string, McpTool>();
  for (const row of [...((namePage.data as McpTool[]) || []), ...((descriptionPage.data as McpTool[]) || [])]) {
    if (!merged.has(row.id)) merged.set(row.id, row);
  }
  return { items: withDisplayCategories(keep([...merged.values()])), total: nameCount + descriptionCount };
}

// Keep each generated shard comfortably below the protocol ceiling and small
// enough that a transient database issue cannot turn a very large response
// into an empty sitemap. Four shards cover the current directory.
export const TOOL_SITEMAP_PAGE_SIZE = 5000;
// Supabase/PostgREST commonly caps a response at 1,000 rows even when a
// larger range is requested. Keep sitemap pages large for the URL protocol,
// but read them in bounded API-sized windows so the page never silently stops
// at the first 1,000 rows.
const TOOL_QUERY_BATCH_SIZE = 1000;

/** One deterministic sitemap page, kept below the protocol URL ceiling. */
export async function getToolNamesPage(offset = 0, limit = TOOL_SITEMAP_PAGE_SIZE): Promise<{ name: string; slug: string; updated: string | null }[] | null> {
  if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > TOOL_SITEMAP_PAGE_SIZE) return [];
  const tools = await getCachedSitemapCatalog();
  return tools?.slice(offset, offset + limit) ?? null;
}

type SitemapTool = { name: string; slug: string; updated: string | null };

/**
 * Read the catalog once per cache window, then paginate the already-deduped
 * canonical URL set. A repository can appear more than once in mcp_tools
 * (for example, casing differences in GitHub URLs); deduping each shard in
 * isolation would put the same canonical URL in multiple sitemap shards.
 */
const getCachedSitemapCatalog = unstable_cache(
  async (): Promise<SitemapTool[] | null> => {
    const supabase = getSupabase();
    if (!supabase) return null;

    const rows: { repo_name: string | null; github_url: string; description: string | null; stars: number | null; last_updated: string | null; status: string | null }[] = [];
    const maxRows = 50_000;
    const batchSize = TOOL_QUERY_BATCH_SIZE;
    const concurrency = 6;

    for (let offset = 0; offset < maxRows; offset += batchSize * concurrency) {
      const ranges = Array.from({ length: concurrency }, (_, index) => {
        const start = offset + index * batchSize;
        return { start, end: Math.min(start + batchSize - 1, maxRows - 1) };
      }).filter(({ start }) => start < maxRows);

      const batches = await Promise.all(ranges.map(({ start, end: batchEnd }) => {
        const cursor = start;
        return supabase
        .from("mcp_tools")
        .select("id, repo_name, github_url, description, stars, last_updated, status")
        .in("status", ["approved", "pending"])
        .order("stars", { ascending: false, nullsFirst: false })
        .order("id", { ascending: true })
        .range(cursor, batchEnd);
      }));

      let sawRows = false;
      for (const { data, error } of batches) {
        if (error || !data) return null;
        const batchRows = data as { repo_name: string | null; github_url: string; description: string | null; stars: number | null; last_updated: string | null; status: string | null }[];
        if (batchRows.length > 0) sawRows = true;
        rows.push(...batchRows);
      }
      if (!sawRows || batches.some(({ data }) => !data || data.length < batchSize)) break;
    }

    const seen = new Set<string>();
    const out: SitemapTool[] = [];
    for (const row of rows) {
      if (!row.repo_name || isBlocked(row.repo_name, { status: row.status })) continue;
      // Filter before deduping: when a repository has more than one row, the
      // described one should decide whether its slug is offered, not whichever
      // row happens to be read first.
      if (!listingIsIndexable(row)) continue;
      const slug = toolSlug(row.github_url, row.repo_name);
      if (seen.has(slug)) continue;
      seen.add(slug);
      out.push({ name: row.repo_name, slug, updated: row.last_updated });
    }
    return out;
  },
  ["repository-sitemap-catalog"],
  { revalidate: 300, tags: ["repository-sitemap", "repository-tools"] },
);

/* All tool names (for callers that need one bounded list). */
export async function getAllToolNames(max = 50000): Promise<{ name: string; slug: string; updated: string | null }[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const out: { name: string; slug: string; updated: string | null }[] = [];
  const seen = new Set<string>();
  let offset = 0;
  const batch = 1000;
  while (out.length < max) {
    const { data, error } = await supabase
      .from("mcp_tools")
      .select("id, repo_name, github_url, last_updated, status")
      .in("status", ["approved", "pending"])
      // Offset pagination is only safe when the ordering is deterministic.
      // `stars` alone has many ties, so use the immutable row id as a stable
      // secondary key to prevent skipped/duplicated sitemap URLs between
      // batches.
      .order("stars", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .range(offset, offset + batch - 1);
    if (error || !data || data.length === 0) break;
    for (const r of data as { repo_name: string | null; github_url: string; last_updated: string | null; status: string | null }[]) {
      if (r.repo_name && !isBlocked(r.repo_name, { status: r.status })) {
        const slug = toolSlug(r.github_url, r.repo_name);
        if (!seen.has(slug)) {
          seen.add(slug);
          out.push({ name: r.repo_name, slug, updated: r.last_updated });
        }
      }
    }
    if (data.length < batch) break;
    offset += batch;
  }
  return out.slice(0, max);
}

export async function getCategoryCounts(): Promise<Record<string, number>> {
  const summary = await getCachedCatalogSummary();
  return summary?.counts ?? {};
}

/* Fetch a repo's README markdown server-side (optional GitHub token). */
export async function getReadme(repoPath: string): Promise<string> {
  if (!/^[\w-]+\/[\w.-]+$/.test(repoPath)) return "";
  return getCachedReadme(repoPath);
}

const MAX_README_CHARS = 120_000;

const getCachedReadme = unstable_cache(
  async (repoPath: string): Promise<string> => {
  const headers: HeadersInit = { Accept: "application/vnd.github.v3.raw" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `token ${process.env.GITHUB_TOKEN}`;
  try {
    // The README is decoration. A handful of listings returned 502/503 while
    // the rest of the directory answered from cache, because this fetch could
    // hang until the proxy gave up. Give it a deadline and render without it.
    const res = await fetch(`https://api.github.com/repos/${repoPath}/readme`, {
      headers,
      next: { revalidate: 21600 },
      signal: AbortSignal.timeout(4000),
    }).catch(() => null);
    if (!res) return "";
    if (!res.ok) return "";
    if (!res.body) return (await res.text()).slice(0, MAX_README_CHARS);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let content = "";
    while (content.length < MAX_README_CHARS) {
      const { done, value } = await reader.read();
      if (done) break;
      content += decoder.decode(value, { stream: true });
    }
    await reader.cancel();
    return content.slice(0, MAX_README_CHARS);
  } catch {
    return "";
  }
  },
  ["repository-readme"],
  { revalidate: 21600, tags: ["repository-readmes"] },
);

/* Related tools by language / topic / star similarity (ported heuristic). */
export function relatedTools(tool: McpTool, pool: McpTool[], limit = 6): McpTool[] {
  const topics = new Set((tool.topics || []).map((t) => t.toLowerCase()));
  return pool
    .filter((t) => t.id !== tool.id && t.repo_name && t.github_url)
    .map((t) => {
      let score = 0;
      if (t.language && tool.language && t.language === tool.language) score += 3;
      const overlap = (t.topics || []).filter((x) => topics.has(x.toLowerCase())).length;
      score += overlap * 2;
      if (t.category && tool.category && t.category === tool.category) score += 2;
      const ratio = (t.stars || 0) / Math.max(tool.stars || 1, 1);
      if (ratio >= 0.5 && ratio <= 2) score += 1;
      return { t, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.t);
}
