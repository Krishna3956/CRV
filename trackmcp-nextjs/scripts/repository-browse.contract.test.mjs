import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const nav = await readFile(new URL("src/components/Nav.tsx", root), "utf8");
const browse = await readFile(new URL("src/components/repository/BrowseClient.tsx", root), "utf8");
const queries = await readFile(new URL("src/lib/repository/queries.ts", root), "utf8");
const config = await readFile(new URL("next.config.ts", root), "utf8");
const repositoryPage = await readFile(new URL("src/app/repository/page.tsx", root), "utf8");

test("repository navigation exposes Browse all instead of navigating on the parent click", () => {
  assert.match(nav, /label: "Browse all", href: "\/repository"/);
  assert.match(nav, /aria-expanded=\{repoOpen\}/);
  assert.match(nav, /onClick=\{\(\) => setRepoOpen/);
  assert.doesNotMatch(nav, /<a\s+href="\/repository"[\s\S]{0,120}>\s*Repository/);
  assert.match(nav, /<Link[\s\S]*href=\{r\.href\}[\s\S]*onClick=\{\(\) => setRepoOpen\(false\)\}/);
});

test("repository first render does not block on a full catalog category scan", () => {
  assert.doesNotMatch(repositoryPage, /getCategoryCounts/);
  assert.match(repositoryPage, /categoryCounts=\{\{\}\}/);
  assert.match(repositoryPage, /Category totals are loaded lazily/);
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
