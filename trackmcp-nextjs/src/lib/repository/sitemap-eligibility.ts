/* Which listings belong in the tool sitemap.

   The sitemap used to submit every pending row, and pending is the normal state
   of almost the whole directory, so it invited Google to index thousands of
   pages whose only text was a repository name. A listing now has to say
   something to be offered for indexing: a description with at least a short
   sentence in it. Nothing a visitor can reach changes, no page is noindexed,
   and a listing that is dropped from the sitemap stays exactly where it was. */

export const SITEMAP_MIN_DESCRIPTION_CHARS = 40;

export function sitemapDescriptionIsSubstantial(description: string | null | undefined): boolean {
  return (description ?? "").trim().length >= SITEMAP_MIN_DESCRIPTION_CHARS;
}
