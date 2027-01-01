"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Package, ChevronDown, ArrowRight } from "lucide-react";
import type { McpTool } from "@/lib/repository/types";
import { normalizeCategory } from "@/lib/repository/types";
import { browseToolsAction, searchToolsAction, toolsByCategoryAction } from "@/lib/repository/actions";
import type { ToolSearchResult } from "@/lib/repository/queries";
import { SearchBar } from "./SearchBar";
import { FilterBar } from "./FilterBar";
import { CategoryFilter } from "./CategoryFilter";
import { SubmitToolDialog } from "./SubmitToolDialog";
import { ToolCard } from "./ToolCard";
import { EarlyAccessButton } from "@/components/EarlyAccessButton";
import { formatCount } from "../../lib/format/number";

/* Browse view for the MCP directory: search, category, sort, and "Reveal more"
   pagination — ported from the live home-client, restyled to TrackMCP. Initial
   tools are server-rendered (SEO); search runs against the whole catalog on the
   server and category rows are fetched on demand. */

// One page of catalog-wide search results at a time.
const SEARCH_PAGE_SIZE = 24;

// One page of the unfiltered catalog at a time. Browsing with no search and no
// category used to be limited to the popularity snapshot the page shipped with.
const BROWSE_PAGE_SIZE = 60;

// A search request gets a deadline and a single retry. Nothing used to bound
// the server action, so a stalled Supabase query left the loading skeleton up
// indefinitely: the request never settled, so no error branch ever ran, and the
// only way out was a reload.
const SEARCH_TIMEOUT_MS = 6000;
const SEARCH_ATTEMPTS = 2;

function withSearchDeadline<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("repository search timed out")), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function searchWithRetry(term: string, limit: number, offset: number): Promise<ToolSearchResult> {
  let lastError: unknown = new Error("repository search failed");
  for (let attempt = 0; attempt < SEARCH_ATTEMPTS; attempt += 1) {
    try {
      return await withSearchDeadline(searchToolsAction(term, limit, offset), SEARCH_TIMEOUT_MS);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

type SearchState = {
  query: string;
  items: McpTool[];
  total: number;
  nextOffset: number;
  loading: boolean;
  exhausted: boolean;
  failed: boolean;
};

export function BrowseClient({
  initialTools,
  totalCount,
  initialQuery = "",
  initialNextOffset = 0,
  trendingToolIds,
  categoryCounts = {},
  newestTools = [],
}: {
  initialTools: McpTool[];
  totalCount: number;
  initialQuery?: string;
  /** Catalog rows already shipped in `initialTools`, where browse paging resumes. */
  initialNextOffset?: number;
  trendingToolIds?: string[];
  categoryCounts?: Record<string, number>;
  /**
   * The newest accepted listings, shown above the popularity grid. Without it a
   * listing submitted today has zero stars and sits at the bottom of the whole
   * directory, which reads as "my submission never appeared".
   */
  newestTools?: McpTool[];
}) {
  const [input, setInput] = useState(initialQuery);
  const [sortBy, setSortBy] = useState("stars");
  // The server already accepts ?q=; take the category from the URL too so a
  // shared link lands on the same filtered view.
  const [category, setCategory] = useState(() => {
    if (typeof window === "undefined") return "all";
    return new URLSearchParams(window.location.search).get("category") || "all";
  });
  const [visible, setVisible] = useState(12);
  const [tools, setTools] = useState<McpTool[]>(initialTools);
  const [search, setSearch] = useState<SearchState>({
    query: "",
    items: [],
    total: 0,
    nextOffset: 0,
    loading: false,
    exhausted: false,
    failed: false,
  });
  const [loadingCat, setLoadingCat] = useState(false);
  const [browseNextOffset, setBrowseNextOffset] = useState(initialNextOffset);
  const [browseExhausted, setBrowseExhausted] = useState(false);
  const [browseLoading, setBrowseLoading] = useState(false);
  const [browseFailed, setBrowseFailed] = useState(false);
  const [categoryLoadedCount, setCategoryLoadedCount] = useState(0);
  const [categoryExhausted, setCategoryExhausted] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  // Search covers the whole catalog: the page itself only ships a popularity
  // snapshot for first paint and SEO, so filtering just that snapshot hid most
  // of the directory. The snapshot still filters instantly while a query is in
  // flight, and the catalog-wide answer replaces it when it lands.
  useEffect(() => {
    const term = input.trim();
    // Short queries are answered from the shipped snapshot; `serverSearchActive`
    // already ignores whatever the last server answer was.
    if (term.length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setSearch((prev) => ({ ...prev, loading: true }));
      try {
        const result = await searchWithRetry(term, SEARCH_PAGE_SIZE, 0);
        if (cancelled) return;
        setSearch({
          query: term.toLowerCase(),
          items: result.items,
          total: result.total,
          nextOffset: SEARCH_PAGE_SIZE,
          loading: false,
          exhausted: result.items.length === 0,
          failed: false,
        });
      } catch {
        if (cancelled) return;
        setSearch({ query: "", items: [], total: 0, nextOffset: 0, loading: false, exhausted: true, failed: true });
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [input]);

  // Keep the visible search and category in the URL. Without this, filtering to
  // 82 results left the address at /repository, so the view could not be linked,
  // shared, or restored with the back button.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (search.query) params.set("q", search.query);
    else params.delete("q");
    if (category !== "all") params.set("category", category);
    else params.delete("category");
    const query = params.toString();
    const next = `${window.location.pathname}${query ? `?${query}` : ""}`;
    const current = `${window.location.pathname}${window.location.search}`;
    if (next !== current) window.history.replaceState(null, "", next);
  }, [search.query, category]);

  // fetch a category's tools on demand
  useEffect(() => {
    if (category === "all") return;
    let cancelled = false;
    (async () => {
      setVisible(12);
      setLoadingCat(true);
      setCategoryLoadedCount(0);
      setCategoryExhausted(false);
      try {
        const rows = await toolsByCategoryAction(category, 500, 0);
        if (cancelled) return;
        setCategoryLoadedCount(rows.length);
        setCategoryExhausted(rows.length < 500);
        setTools((prev) => {
          const ids = new Set(prev.map((x) => x.id));
          return [...prev, ...rows.filter((x) => !ids.has(x.id))];
        });
      } finally {
        if (!cancelled) setLoadingCat(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [category]);

  const q = input.trim().toLowerCase();

  // Instant feedback from the snapshot that shipped with the page.
  const localMatches = useMemo(() => {
    return tools
      .filter((t) => t.repo_name && t.github_url)
      .filter((t) => (category === "all" ? true : normalizeCategory(t.category) === category))
      .filter(
        (t) =>
          !q ||
          t.repo_name?.toLowerCase().includes(q) ||
          t.description?.toLowerCase().includes(q) ||
          t.topics?.some((tp) => tp.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        if (sortBy === "recent")
          return new Date(b.last_updated || 0).getTime() - new Date(a.last_updated || 0).getTime();
        if (sortBy === "name") return (a.repo_name || "").localeCompare(b.repo_name || "") || a.id.localeCompare(b.id);
        return (b.stars || 0) - (a.stars || 0) || a.id.localeCompare(b.id);
      });
  }, [tools, q, category, sortBy]);

  // Catalog-wide answer for the query currently typed, once the server has it.
  const serverSearchActive = q.length >= 2 && search.query === q;
  const serverMatches = useMemo(() => {
    if (!serverSearchActive) return [];
    return search.items
      .filter((t) => t.repo_name && t.github_url)
      .filter((t) => (category === "all" ? true : normalizeCategory(t.category) === category));
  }, [serverSearchActive, search.items, category]);

  const matches = serverSearchActive ? serverMatches : localMatches;
  const searchFailed = search.failed && q.length >= 2;

  // Trending is a directory-wide property, not a property of whichever
  // search/category slice happens to be loaded in the browser.
  const trending = useMemo(
    () => new Set(trendingToolIds || initialTools.slice(0, 5).map((tool) => tool.id)),
    [initialTools, trendingToolIds],
  );

  const displayed = q ? matches : matches.slice(0, visible);
  const categoryTotal = category === "all" ? 0 : categoryCounts[category] ?? categoryLoadedCount;
  const browseMore = !q && category === "all" && !browseExhausted;
  const hasMore = q
    ? serverSearchActive && !search.exhausted && search.items.length < search.total
    : visible < matches.length ||
      browseMore ||
      (category !== "all" && !categoryExhausted && categoryLoadedCount < categoryTotal + (categoryCounts[category] === undefined ? 1 : 0));
  const activeFilters = (category !== "all" ? 1 : 0) + (q ? 1 : 0);
  const availableLabel = q
    ? serverSearchActive
      ? search.total
      : localMatches.length
    : category !== "all"
      ? categoryTotal
      : totalCount;

  // Shown instead of an endless skeleton when the search call runs out of
  // attempts: the visitor gets a real error and a way to try again.
  const retrySearch = async () => {
    const term = input.trim();
    if (term.length < 2) return;
    setSearch((prev) => ({ ...prev, loading: true, failed: false }));
    try {
      const result = await searchWithRetry(term, SEARCH_PAGE_SIZE, 0);
      setSearch({
        query: term.toLowerCase(),
        items: result.items,
        total: result.total,
        nextOffset: SEARCH_PAGE_SIZE,
        loading: false,
        exhausted: result.items.length === 0,
        failed: false,
      });
    } catch {
      setSearch({ query: "", items: [], total: 0, nextOffset: 0, loading: false, exhausted: true, failed: true });
    }
  };

  const revealMore = async () => {
    if (q && serverSearchActive) {
      const nextOffset = search.nextOffset;
      setSearch((current) => ({ ...current, loading: true }));
      try {
        const result = await searchWithRetry(q, SEARCH_PAGE_SIZE, nextOffset);
        setSearch((current) => {
          const ids = new Set(current.items.map((t) => t.id));
          return {
            ...current,
            items: [...current.items, ...result.items.filter((t) => !ids.has(t.id))],
            total: result.total,
            nextOffset: nextOffset + SEARCH_PAGE_SIZE,
            loading: false,
            exhausted: result.items.length === 0,
          };
        });
      } catch {
        setSearch((current) => ({ ...current, loading: false, exhausted: true, failed: true }));
      }
      return;
    }
    // No search, no category: continue the catalog from where the server's
    // snapshot stopped instead of revealing more of the same 300 rows.
    if (category === "all" && !q) {
      // Reveal the rows the page already shipped before asking the server for
      // more, so the first clicks cost nothing.
      if (visible < matches.length) {
        setVisible((current) => current + 12);
        return;
      }
      if (browseLoading || browseExhausted) return;
      setBrowseLoading(true);
      try {
        const page = await browseToolsAction(browseNextOffset, BROWSE_PAGE_SIZE);
        setBrowseNextOffset(page.nextOffset);
        setBrowseExhausted(page.exhausted);
        setBrowseFailed(false);
        setTools((prev) => {
          const ids = new Set(prev.map((x) => x.id));
          return [...prev, ...page.items.filter((x) => !ids.has(x.id))];
        });
      } catch {
        setBrowseFailed(true);
      } finally {
        setBrowseLoading(false);
      }
      setVisible((current) => current + 12);
      return;
    }
    const categoryTotalKnown = categoryCounts[category] !== undefined;
    if (category !== "all" && visible >= matches.length && !categoryExhausted && (!categoryTotalKnown || categoryLoadedCount < categoryTotal)) {
      setLoadingCat(true);
      try {
        const rows = await toolsByCategoryAction(category, 500, categoryLoadedCount);
        setCategoryExhausted(rows.length < 500);
        setCategoryLoadedCount((current) => current + rows.length);
        setTools((prev) => {
          const ids = new Set(prev.map((x) => x.id));
          return [...prev, ...rows.filter((x) => !ids.has(x.id))];
        });
      } finally {
        setLoadingCat(false);
      }
    }
    setVisible((current) => current + 12);
  };

  return (
    <>
      {/* hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[300px] bg-squares dots-mask-top opacity-70" />
        <div className="relative mx-auto max-w-3xl px-6 py-14 text-center sm:py-16">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-[12px] font-medium text-brand shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" /> MCP Repository
          </span>
          <h1 className="mx-auto mt-5 max-w-[18ch] text-balance text-[34px] font-medium leading-[1.05] tracking-[-0.03em] text-ink sm:text-[46px]">
            Browse MCP servers by what they do
          </h1>
          <p className="mx-auto mt-4 max-w-[54ch] text-[16px] leading-[1.5] text-muted sm:text-[18px]">
            Explore the Model Context Protocol: find servers and tools by what they do,
            inspect their documentation, and see what the community is building.
          </p>
          <div className="mt-7 flex justify-center">
            <SearchBar value={input} onChange={setInput} />
          </div>
        </div>
      </section>

      {/* repository sections */}
      <section className="border-b border-line bg-mist">
        <div className="mx-auto max-w-6xl px-6 py-4">
          <nav
            aria-label="Repository sections"
            className="flex flex-wrap items-center justify-center gap-2"
          >
            {[
              { label: "Browse all", href: "/repository", active: true },
              { label: "What's new", href: "/new", active: false },
              { label: "Popular", href: "/top-mcp", active: false },
              { label: "Categories", href: "/categories", active: false },
              { label: "Submit your MCP", href: "/submit-mcp", active: false },
            ].map(({ label, href, active }) => (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-ink text-white shadow-sm"
                    : "bg-white text-muted hover:text-ink"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      {/* filters */}
      <section className="mx-auto max-w-6xl px-6 pt-10">
        <CategoryFilter selected={category} onChange={setCategory} />
      </section>

      {/* directory */}
      <section className="mx-auto max-w-6xl px-6 py-8">
        {newestTools.length > 0 && !q && category === "all" && sortBy === "stars" && (
          <div className="mb-10">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="text-[16px] font-semibold text-ink">Just added</h2>
              <Link
                href="/new"
                className="text-[13px] text-muted underline transition-colors hover:text-ink"
              >
                See everything new
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {newestTools.map((t) => (
                <ToolCard
                  key={`new-${t.id}`}
                  name={t.repo_name || "Unknown"}
                  description={t.description || ""}
                  stars={t.stars || 0}
                  githubUrl={t.github_url}
                  language={t.language || undefined}
                  topics={t.topics || undefined}
                />
              ))}
            </div>
          </div>
        )}

        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <p className="text-[18px] font-semibold text-ink">
              {activeFilters
                // While a category's tools are still loading the count is 0,
                // so the page used to say "0 matching" above a full list of
                // results. Say what is actually happening instead.
                ? loadingCat && !q
                  ? "Loading matches…"
                  // A category loads at most 500 rows, so "500 matching" was the
                  // cap dressed up as a total. Say "500+" until the catalog says
                  // otherwise.
                  : `${category !== "all" && !q && categoryCounts[category] === undefined && availableLabel >= 500 && !categoryExhausted ? `${formatCount(500)}+` : formatCount(availableLabel)} matching`
                : "MCP servers and tools"}
            </p>
            {serverSearchActive && search.loading && (
              <span className="text-[12.5px] text-muted">Searching…</span>
            )}
            {activeFilters > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCategory("all");
                  setInput("");
                }}
                className="inline-flex items-center gap-1 text-[12.5px] text-muted underline transition-colors hover:text-ink"
              >
                Clear filters
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <FilterBar sortBy={sortBy} onSortChange={setSortBy} />
            <SubmitToolDialog />
          </div>
        </div>

        {searchFailed && (
          <div className="mb-6 rounded-2xl border border-line bg-mist px-6 py-8 text-center">
            <h3 className="text-[18px] font-medium text-ink">Search is temporarily unavailable</h3>
            <p className="mx-auto mt-2 max-w-md text-[14.5px] text-muted">
              {matches.length > 0
                ? "Directory search could not be reached, so these are matches from the most popular servers only."
                : "Directory search could not be reached. Nothing is wrong with the tool you are looking for."}
            </p>
            <button
              type="button"
              onClick={() => void retrySearch()}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-white px-5 py-2.5 text-[14px] font-medium text-ink shadow-sm transition-colors hover:bg-paper"
            >
              Try again
            </button>
          </div>
        )}

        {searchFailed && matches.length === 0 ? null : (search.loading || loadingCat) && matches.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-2xl bg-mist" />
            ))}
          </div>
        ) : matches.length === 0 ? (
          <div className="py-24 text-center">
            <span className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-mist text-faint">
              <Package className="h-7 w-7" />
            </span>
            <h3 className="text-[18px] font-medium text-ink">No tools found</h3>
            <p className="mx-auto mt-2 max-w-md text-[14.5px] text-muted">
              Try a different search or category, or submit the first matching tool.
            </p>
          </div>
        ) : (
          <>
            <div ref={gridRef} className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {displayed.map((t) => (
                <ToolCard
                  key={t.id}
                  name={t.repo_name || "Unknown"}
                  description={t.description || ""}
                  stars={t.stars || 0}
                  githubUrl={t.github_url}
                  language={t.language || undefined}
                  topics={t.topics || undefined}
                  isTrending={trending.has(t.id)}
                />
              ))}
            </div>

            {browseFailed && (
              <p className="mt-6 text-center text-[13px] text-muted">
                Could not load more of the directory just now. Try again.
              </p>
            )}

            {hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => void revealMore()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-white px-6 py-3 text-[14px] font-medium text-ink shadow-sm transition-colors hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {browseLoading ? "Loading…" : "Reveal more"}
                  <ChevronDown size={16} className="text-faint" />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* product CTA — repository is lead-gen into TrackMCP */}
      <section className="border-t border-line bg-paper">
        <div className="mx-auto max-w-4xl px-6 py-16 text-center">
          <span className="text-[12px] font-medium uppercase tracking-[0.04em] text-brand">
            Shipped an MCP server?
          </span>
          <h2 className="mx-auto mt-3 max-w-[22ch] text-[26px] font-medium leading-[1.12] tracking-[-0.02em] text-ink sm:text-[32px]">
            See who actually uses it, and what to fix
          </h2>
          <p className="mx-auto mt-3 max-w-[52ch] text-[15.5px] leading-[1.5] text-muted">
            TrackMCP is analytics for your MCP server. Wrap it in one line of code and see
            adoption, sessions, outcomes, and the silent failures hiding inside a 200 OK.
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <EarlyAccessButton size="lg" />
            <Link
              href="/features"
              className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-body transition-colors hover:text-ink"
            >
              See the product <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
