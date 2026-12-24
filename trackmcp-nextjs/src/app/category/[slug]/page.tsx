import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PageFrame } from "@/components/PageFrame";
import { RepoListing } from "@/components/repository/RepoListing";
import { getCategoryCounts, getToolsByCategory } from "@/lib/repository/queries";
import { categoryFromSlug } from "@/lib/repository/types";
import { breadcrumbJsonLd, pageMeta, serializeJsonLd } from "@/lib/seo";
import { formatCount } from "../../../lib/format/number";

export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = categoryFromSlug(slug);
  if (!category) {
    return pageMeta({
      title: "Category not found | TrackMCP",
      description: "The requested MCP server category could not be found.",
      path: `/category/${slug}`,
      index: false,
    });
  }
  return pageMeta({
    title: `${category}, MCP servers | TrackMCP`,
    description: `Browse ${category} Model Context Protocol servers and tools in the TrackMCP directory, ranked by GitHub stars.`,
    path: `/category/${slug}`,
  });
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = categoryFromSlug(slug);
  if (!category) notFound();

  const [tools, counts] = await Promise.all([getToolsByCategory(category, 300), getCategoryCounts()]);
  // The category's own total, not the length of this page: a 300-row page used
  // to introduce itself as "300 MCP servers", which disagreed with both the
  // category tiles and the sitemap.
  const total = counts[category] ?? tools.length;
  const subtitle =
    total > tools.length
      ? `Showing the top ${formatCount(tools.length)} of ${formatCount(total)} MCP servers and tools in ${category}, ranked by GitHub stars.`
      : `${formatCount(total)} MCP servers and tools in ${category}, ranked by GitHub stars.`;
  const breadcrumbSchema = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "MCP Categories", path: "/categories" },
    { name: category, path: `/category/${slug}` },
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }} />
      <Nav />
      <main className="flex-1">
        <PageFrame>
          <RepoListing
            eyebrow="MCP Repository · Categories"
            title={category}
            subtitle={subtitle}
            tools={tools}
          />
        </PageFrame>
      </main>
      <Footer />
    </>
  );
}
