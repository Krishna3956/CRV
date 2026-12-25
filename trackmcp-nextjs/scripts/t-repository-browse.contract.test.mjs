import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const nav = await readFile(new URL("src/components/Nav.tsx", root), "utf8");
const browse = await readFile(new URL("src/components/repository/BrowseClient.tsx", root), "utf8");
const queries = await readFile(new URL("src/lib/repository/queries.ts", root), "utf8");
const config = await readFile(new URL("next.config.ts", root), "utf8");
const repositoryPage = await readFile(new URL("src/app/repository/page.tsx", root), "utf8");
const toolPage = await readFile(new URL("src/app/tool/[name]/page.tsx", root), "utf8");
const categoryPage = await readFile(new URL("src/app/category/[slug]/page.tsx", root), "utf8");
const actions = await readFile(new URL("src/lib/repository/actions.ts", root), "utf8");
const submitRoute = await readFile(new URL("src/app/api/repository/submit/route.ts", root), "utf8");
const newPage = await readFile(new URL("src/app/new/page.tsx", root), "utf8");

test("repository navigation exposes Browse all instead of navigating on the parent click", () => {
  assert.match(nav, /label: "Browse all", href: "\/repository"/);
  assert.match(nav, /aria-expanded=\{repoOpen\}/);
  assert.match(nav, /onClick=\{\(\) => setRepoOpen/);
  assert.doesNotMatch(nav, /<a\s+href="\/repository"[\s\S]{0,120}>\s*Repository/);
  assert.match(nav, /<Link[\s\S]*href=\{r\.href\}[\s\S]*onClick=\{\(\) => setRepoOpen\(false\)\}/);
});

test("the directory shows real category totals without a second catalog scan", () => {
  // The page used to pass an empty object and claim the totals loaded lazily
  // when a category was picked. Nothing loaded them, so every category past the
  // 500-row load cap could only say "500+". The totals come from the catalog
  // summary the page already reads for its total, so they cost no extra scan.
  assert.match(repositoryPage, /getCategoryCounts/);
  assert.match(repositoryPage, /categoryCounts=\{categoryCounts\}/);
  assert.doesNotMatch(repositoryPage, /categoryCounts=\{\{\}\}/);
  assert.match(queries, /const getCachedCatalogSummary = unstable_cache\(/);
  assert.match(queries, /\["repository-catalog-summary"\]/);
  assert.match(queries, /export async function getCategoryCounts[\s\S]{0,200}getCachedCatalogSummary\(\)/);
  assert.match(queries, /export async function getToolCount[\s\S]{0,200}getCachedCatalogSummary\(\)/);
  // An unreadable catalog must still never publish an invented total.
  assert.match(browse, /categoryCounts\[category\] === undefined/);
  assert.match(browse, /formatCount\(500\)\}\+/);
});

test("browse uses the full category count and paginates category rows", () => {
  assert.match(browse, /categoryCounts\?: Record<string, number>/);
  assert.match(browse, /categoryCounts\[category\]/);
  assert.match(browse, /toolsByCategoryAction\(category, 500, categoryLoadedCount\)/);
  assert.match(queries, /getToolsByCategory\(category: string, limit = 300, offset = 0\)/);
  assert.match(queries, /const requestedOffset = offset/);
  assert.match(queries, /\.range\(cursor, cursor \+ batch - 1\)/);
});

test("search has a dedicated repo-name query for newly submitted rows", () => {
  assert.match(queries, /\.ilike\("repo_name", pattern\)/);
  assert.match(queries, /const merged = new Map<string, McpTool>\(\)/);
});

test("server actions trust the public hosts that front the App Runner origin", () => {
  // Cloudflare forwards trackmcp.com to App Runner, so `x-forwarded-host` is the
  // *.awsapprunner.com host while browsers send the public host in `Origin`.
  // Without these allowed origins Next aborts every Server Action with a 500.
  assert.match(config, /experimental: \{/);
  assert.match(config, /serverActions: \{/);
  assert.match(config, /allowedOrigins: \["trackmcp\.com", "www\.trackmcp\.com", "app\.trackmcp\.com"\]/);
});

test("search matches names and descriptions across the whole catalog, never github_url", () => {
  // Every row's github_url contains "github.com", so matching it made a term
  // like "github" match the entire catalog and hide the real matches.
  assert.doesNotMatch(queries, /github_url\.ilike/);
  assert.match(queries, /\.ilike\("repo_name", pattern\)/);
  assert.match(queries, /\.ilike\("description", pattern\)/);
  assert.match(queries, /total: nameCount \+ descriptionCount/);
});

test("search reports the catalog-wide match count and pages through all of it", () => {
  assert.match(queries, /searchToolsQuery\(query: string, limit = 60, offset = 0\): Promise<ToolSearchResult>/);
  assert.match(queries, /count: "exact", head: true/);
  assert.match(queries, /\.not\("repo_name", "ilike", pattern\)/);
  assert.match(queries, /\.range\(nameStart, nameStart \+ nameSize - 1\)/);
  assert.match(queries, /\.range\(descriptionStart, descriptionStart \+ descriptionSize - 1\)/);
});

test("the browse view searches the whole catalog on the server and pages the results", () => {
  assert.match(browse, /const SEARCH_PAGE_SIZE = 24/);
  // The action now runs through searchWithRetry, which bounds it and retries once.
  assert.match(browse, /searchWithRetry\(term, SEARCH_PAGE_SIZE, 0\)/);
  assert.match(browse, /searchWithRetry\(q, SEARCH_PAGE_SIZE, nextOffset\)/);
  assert.match(browse, /const serverSearchActive = q\.length >= 2 && search\.query === q/);
  assert.doesNotMatch(browse, /searchToolsAction\(input, 500\)/);
});

test("a stalled search call has a deadline, one retry and a visible error state", () => {
  // A server action with no bound left the loading skeleton up forever: the
  // request never settled, so no error branch ran and only a reload recovered.
  assert.match(browse, /const SEARCH_TIMEOUT_MS = 6000/);
  assert.match(browse, /const SEARCH_ATTEMPTS = 2/);
  assert.match(browse, /function withSearchDeadline<T>\(work: Promise<T>, ms: number\): Promise<T>/);
  assert.match(browse, /async function searchWithRetry\(term: string, limit: number, offset: number\)/);
  assert.match(browse, /searchWithRetry\(term, SEARCH_PAGE_SIZE, 0\)/);
  assert.match(browse, /searchWithRetry\(q, SEARCH_PAGE_SIZE, nextOffset\)/);
  assert.match(browse, /Search is temporarily unavailable/);
  assert.match(browse, /onClick=\{\(\) => void retrySearch\(\)\}/);
  assert.match(browse, /const searchFailed = search\.failed && q\.length >= 2/);
  assert.doesNotMatch(browse, /await searchToolsAction\(/);
});

test("a backend search error throws instead of being painted as no matches", () => {
  assert.doesNotMatch(queries, /error\) return \{ items: \[\], total: 0 \};/);
  assert.match(queries, /throw new Error\("repository search failed"\)/);
});

test("browsing with no search reaches the whole catalog, not just the shipped snapshot", () => {
  // The unfiltered directory stopped at the 300 rows the page shipped for
  // first paint, so 300 of the catalog was all anyone could browse to.
  assert.match(actions, /export async function browseToolsAction\(offset = 0, limit = 60\)/);
  assert.match(queries, /export async function getBrowseToolsPage\(offset = 0, limit = 60\): Promise<BrowsePage>/);
  assert.match(queries, /nextOffset: offset \+ rows\.length/);
  assert.match(browse, /const BROWSE_PAGE_SIZE = 60/);
  assert.match(browse, /browseToolsAction\(browseNextOffset, BROWSE_PAGE_SIZE\)/);
  assert.match(browse, /const browseMore = !q && category === "all" && !browseExhausted/);
  assert.match(browse, /initialNextOffset\?: number/);
  assert.match(repositoryPage, /initialNextOffset=\{BROWSE_INITIAL_SIZE\}/);
  assert.match(repositoryPage, /getTopTools\(BROWSE_INITIAL_SIZE\)/);
});

test("one catalog total is quoted everywhere", () => {
  // Rows, distinct /tool/<slug> pages and the length of a 300-row page were all
  // being printed as "the number of tools". They now all read one summary.
  assert.match(queries, /export async function getCatalogSummary\(\): Promise<CatalogSummary \| null>/);
  assert.match(queries, /\["repository-catalog-summary"\]/);
  assert.match(queries, /return \{ total: seen\.size, counts \}/);
  assert.match(queries, /export async function getToolCount\(\): Promise<number> \{\n  const summary = await getCachedCatalogSummary\(\);/);
  assert.match(queries, /export async function getCategoryCounts\(\): Promise<Record<string, number>> \{\n  const summary = await getCachedCatalogSummary\(\);/);
  assert.match(queries, /export async function getToolCountStrict\(\): Promise<number \| null> \{\n  const summary = await getCachedCatalogSummary\(\);/);
  // A category page quotes the category total, never the page length.
  assert.match(categoryPage, /const total = counts\[category\] \?\? tools\.length/);
  assert.doesNotMatch(categoryPage, /subtitle=\{\`\$\{tools\.length\.toLocaleString\(\)\} MCP servers/);
});

test("a tool page is never cached as missing, and a backend error is not a 404", () => {
  // A cached miss lived for six hours per App Runner instance, so one visitor
  // got 404 while the next got the page. A Supabase error was swallowed into
  // the same null, which painted a real tool as not found.
  assert.match(queries, /const TOOL_MISS = "repository tool not found"/);
  assert.match(queries, /if \(isToolMiss\(error\)\) return null;/);
  assert.match(queries, /throw new Error\("repository tool lookup failed"\)/);
  assert.match(queries, /const repoName = githubPath \? githubPath\.repo : decoded;/);
  assert.match(toolPage, /export const revalidate = 300;/);
  assert.doesNotMatch(toolPage, /export const revalidate = 21600;/);
  assert.match(config, /value: "public, s-maxage=300, stale-while-revalidate=60"/);
  assert.match(submitRoute, /revalidatePath\(`\/tool\/\$\{encodeURIComponent\(canonicalSlug\)\}`, "page"\)/);
  assert.match(submitRoute, /revalidateTag\("repository-tools", \{ expire: 0 \}\)/);
});

test("What's New is not answered from a cache a submitter has to wait out", () => {
  // A static page on a 60s revalidate is also kept in the browser's router
  // cache for five minutes, so a new listing took minutes to appear unless the
  // page was reloaded by hand.
  assert.match(newPage, /export const dynamic = "force-dynamic";/);
  assert.doesNotMatch(newPage, /export const revalidate = 60;/);
});
