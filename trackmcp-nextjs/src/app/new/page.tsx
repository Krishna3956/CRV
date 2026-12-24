import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PageFrame } from "@/components/PageFrame";
import { RepoListing } from "@/components/repository/RepoListing";
import { getNewestTools } from "@/lib/repository/queries";

export const metadata: Metadata = pageMeta({
  title: "What's New, latest MCP servers | TrackMCP",
  description:
    "The newest Model Context Protocol servers and tools added to the TrackMCP directory. Discover fresh MCP servers from the community.",
  path: "/new",
});

// What's New is the page a submitter checks the moment they are told their
// listing is live, so it must not be answered from a cache. It used to be a
// static page on a 60s revalidate, and Next also keeps a static page in the
// browser's router cache for five minutes: that is the "wait five minutes or
// pull the page down" behaviour. A dynamic page is refetched on every
// navigation (staleTimes.dynamic is 0) and costs one 60-row query.
export const dynamic = "force-dynamic";

export default async function NewPage() {
  const tools = await getNewestTools(60);
  return (
    <>
      <Nav />
      <main className="flex-1">
        <PageFrame>
          <RepoListing
            eyebrow="MCP Repository"
            title="What's new in MCP"
            subtitle="The latest servers and tools added to the directory, newest first."
            tools={tools}
          />
        </PageFrame>
      </main>
      <Footer />
    </>
  );
}
