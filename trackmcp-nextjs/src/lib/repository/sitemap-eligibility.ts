/* Which listings belong in the tool sitemap.

   The sitemap used to submit every pending row, and pending is the normal state
   of almost the whole directory, so it invited Google to index thousands of
   pages whose only text was a repository name. A listing now has to say
   something to be offered for indexing: a description with at least a short
   sentence in it. Nothing a visitor can reach changes, no page is noindexed,
   and a listing that is dropped from the sitemap stays exactly where it was.

   The bar is a short phrase rather than a full sentence on purpose. A 40
   character rule dropped modelcontextprotocol/servers, whose description is
   "Model Context Protocol Servers" while its page carries a full README, and a
   canonical listing with real content must not disappear from the sitemap. */

export const SITEMAP_MIN_DESCRIPTION_CHARS = 20;

export function sitemapDescriptionIsSubstantial(description: string | null | undefined): boolean {
  return (description ?? "").trim().length >= SITEMAP_MIN_DESCRIPTION_CHARS;
}

/* Which listings are worth Google's crawl.

   A description alone is too weak a bar: 10,657 listings cleared it, Google
   crawled none of them, and Search Console showed 41 clicks in three months.
   A site with almost no links cannot spend crawl budget on ten thousand pages,
   so the sitemap now offers the listings that carry some signal of their own:
   a repository people have starred, or a description long enough to be prose.
   Everything else stays reachable and internally linked; it is simply not
   offered for indexing until it earns a reason. */

export const SITEMAP_MIN_STARS = 20;
export const SITEMAP_MIN_PROSE_CHARS = 120;

export function listingIsIndexable(tool: { description?: string | null; stars?: number | null }): boolean {
  const stars = typeof tool.stars === "number" && Number.isFinite(tool.stars) ? tool.stars : 0;
  if (stars >= SITEMAP_MIN_STARS) return true;
  return (tool.description ?? "").trim().length >= SITEMAP_MIN_PROSE_CHARS;
}
