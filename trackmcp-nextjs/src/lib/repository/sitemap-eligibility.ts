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
