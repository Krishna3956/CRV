import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PageFrame } from "@/components/PageFrame";
import { BrowseClient } from "@/components/repository/BrowseClient";
import { BROWSE_INITIAL_SIZE, getCategoryCounts, getNewestTools, getTopTools, getToolCount } from "@/lib/repository/queries";

export const metadata: Metadata = pageMeta({
  title: "MCP Server Directory and Repository | TrackMCP",
  description:
    "Discover and explore Model Context Protocol tools and servers. Browse the TrackMCP repository, then measure your own MCP server with TrackMCP.",
  path: "/repository",
});

// Keep the initial directory snapshot reasonably fresh. On successful
// submission, the submit route also invalidates this page explicitly.
export const revalidate = 60;

export default async function RepositoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  // getToolCount and getCategoryCounts read the same cached catalog summary,
  // so the per-category totals cost nothing extra here. Without them a category
  // larger than the 500-row load cap could only say "500+".
  const [tools, count, trendingTools, categoryCounts, newestTools] = await Promise.all([
    getTopTools(BROWSE_INITIAL_SIZE),
    getToolCount(),
    getTopTools(5),
    getCategoryCounts(),
    // Six newest accepted listings for the "Just added" strip. A brand-new row
    // has no stars, so popularity order alone hides it at the bottom of 18,000.
    getNewestTools(6),
  ]);
  const params = await searchParams;
  const initialQuery = typeof params.q === "string" ? params.q : "";
  return (
    <>
      <Nav />
      <main className="flex-1">
        <PageFrame>
          <BrowseClient
            initialTools={tools}
            totalCount={count}
            // Where the server's popularity snapshot stopped, so "Reveal more"
            // continues the catalog instead of repeating it.
            initialNextOffset={BROWSE_INITIAL_SIZE}
            initialQuery={initialQuery}
            trendingToolIds={trendingTools.map((tool) => tool.id)}
            // Real per-category totals from the same catalog summary the page
            // total comes from. Empty only if the summary could not be read,
            // and the browse view falls back to "500+" rather than inventing one.
            categoryCounts={categoryCounts}
            newestTools={newestTools}
          />
        </PageFrame>
      </main>
      <Footer />
    </>
  );
}
