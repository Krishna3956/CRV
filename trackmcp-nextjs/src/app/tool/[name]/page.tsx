import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Star, GitBranch, Calendar, ExternalLink, BadgeCheck } from "lucide-react";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PageFrame } from "@/components/PageFrame";
import { MarkdownRenderer } from "@/components/repository/MarkdownRenderer";
import { ToolCard } from "@/components/repository/ToolCard";
import { findToolsByRepoName, getToolByName, getReadme, getTopTools, relatedTools } from "@/lib/repository/queries";
import { ownerFromUrl, repoPathFromUrl, toolSlug } from "@/lib/repository/types";
import type { McpTool } from "@/lib/repository/types";
import { cleanToolSlugParam } from "@/lib/repository/tool-slug-param";
import { extractHeadings, shouldShowToc, generateTocSchema } from "@/lib/repository/toc";
import { TableOfContents } from "@/components/repository/TableOfContents";
import { metaDescription, pageMeta, serializeJsonLd } from "@/lib/seo";
import { listingIsIndexable } from "@/lib/repository/sitemap-eligibility";
import { formatCount } from "../../../lib/format/number";
import { writeSync as writeTrace } from "node:fs";

// A tool page is generated on first request and then kept for five minutes. It
// used to be six hours, which is how a page that already existed could still
// answer 404 to the next visitor: the miss was cached for the same window. The
// row and the README keep their own longer caches, so a re-render is cheap.
export const revalidate = 300;
export const dynamic = "force-static";

// A tool page can allocate its way past the heap ceiling and abort the process
// before any timer-based sampler takes a reading, so this line is written
// synchronously, straight to the descriptor, before the work starts: if a
// render is the thing that dies, the slug is already in the log with no
// matching completion line after it.
function traceTool(event: string, fields: Record<string, unknown>) {
  try {
    writeTrace(1, JSON.stringify({ t: new Date().toISOString(), ev: event, ...fields }) + "\n");
  } catch {
    // Tracing must never be the reason a page fails.
  }
}

function fmtDate(s: string) {
  try {
    return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return s;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ name: string }>;
}): Promise<Metadata> {
  const { name: rawName } = await params;
  const name = cleanToolSlugParam(rawName);
  const tool = await getToolByName(name);
  if (!tool) {
    // A bare name can belong to several repositories. That page lists them, so
    // it is a real page with a real title; only a name nothing carries is a 404.
    const candidates = await findToolsByRepoName(name);
    if (candidates.length > 1) {
      return pageMeta({
        title: `${name}: which MCP server did you mean? | TrackMCP`,
        description: `${candidates.length} MCP servers in the TrackMCP directory are called ${name}. Pick the repository you meant.`,
        path: `/tool/${encodeURIComponent(name)}`,
        index: false,
      });
    }
    return pageMeta({
      title: "Tool not found | TrackMCP",
      description: "The requested MCP server could not be found in the TrackMCP directory.",
      path: `/tool/${encodeURIComponent(name)}`,
      index: false,
    });
  }
  const repo = tool.repo_name || decodeURIComponent(name);
  const slug = toolSlug(tool.github_url, repo);
  const rawDescription = tool.description?.trim() || "";
  const descriptionInput = rawDescription.length >= 70
    ? rawDescription
    : `${repo} is an MCP server in the TrackMCP directory.${rawDescription ? ` ${rawDescription}` : ""} Explore its repository, documentation, and usage details.`;
  const desc = metaDescription(
    descriptionInput,
    `${repo} is a Model Context Protocol server listed in the TrackMCP directory. Explore its documentation, GitHub repository, and usage details.`,
  );
  const canonical = `https://trackmcp.com/tool/${encodeURIComponent(slug)}`;
  const title = `${repo}, MCP server | TrackMCP`;
  // A listing with no stars and no prose is not offered for indexing. Google
  // has never crawled these pages, so noindex loses nothing and stops it
  // spending the little crawl budget the domain has on empty ones.
  const indexable = listingIsIndexable({ description: tool.description, stars: tool.stars });
  // A page served at a non-canonical slug is the same listing at a second
  // address: keep it out of the index and point the crawler at the canonical
  // one, which the alternates entry below already does.
  const canonicalAddress = name === slug;
  return {
    title,
    description: desc,
    alternates: { canonical },
    robots: indexable && canonicalAddress ? undefined : { index: false, follow: true },
    openGraph: {
      title: `${repo}, MCP server`,
      description: desc,
      url: canonical,
      type: "website",
      images: [{ url: `${canonical}/opengraph-image`, width: 1200, height: 630, alt: `${repo} MCP server` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: [`${canonical}/opengraph-image`],
    },
  };
}

/*
 * A bare repo name that more than one listing carries. The visitor gets the
 * candidates with owner and description, so they can pick, instead of a 404 or
 * whichever tool happened to have the most stars.
 */
function AmbiguousListing({ name, tools }: { name: string; tools: McpTool[] }) {
  return (
    <>
      <Nav />
      <main className="flex-1">
        <PageFrame>
          <div className="mx-auto max-w-3xl px-6 py-16">
            <Link
              href="/repository"
              className="inline-flex items-center gap-2 text-[13.5px] text-muted transition-colors hover:text-ink"
            >
              <ArrowLeft size={15} />
              All tools
            </Link>
            <h1 className="mt-6 text-[26px] font-semibold leading-tight text-ink">
              More than one listing is called &ldquo;{name}&rdquo;
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">
              {tools.length} repositories in the directory share that name. Pick the one you meant.
            </p>
            <div className="mt-8 grid grid-cols-1 gap-4">
              {tools.map((tool) => (
                <ToolCard
                  key={tool.id}
                  name={tool.repo_name || name}
                  description={tool.description || ""}
                  stars={tool.stars || 0}
                  githubUrl={tool.github_url}
                  language={tool.language || undefined}
                  topics={tool.topics || undefined}
                  // Two cards called "filesystem" are told apart by the owner,
                  // not by the avatar alone.
                  showOwner
                />
              ))}
            </div>
          </div>
        </PageFrame>
      </main>
      <Footer />
    </>
  );
}

export default async function ToolPage({ params }: { params: Promise<{ name: string }> }) {
  const { name: rawName } = await params;
  // A link pasted into prose arrives with the sentence's punctuation attached.
  // Serve the listing in place rather than redirecting: the redirect was the
  // first attempt and it is fragile here - this route is force-static, and a
  // slug that needs both this correction and the canonical-slug redirect below
  // produced two Location headers that came out as one malformed value. Serving
  // is one render, no Location to be rewritten, and the canonical link in the
  // metadata still points at the clean address.
  const name = cleanToolSlugParam(rawName);
  traceTool("tool-entry", { slug: name });
  const tool = await getToolByName(name);
  if (!tool) {
    // Several owners publish a repository under the same name, so the bare name
    // is not an address. Show the candidates rather than picking one (which is
    // what this used to do, by stars) or answering 404 to a real listing.
    const candidates = await findToolsByRepoName(name);
    if (candidates.length > 1) return <AmbiguousListing name={name} tools={candidates} />;
    notFound();
  }

  // A short slug (the bare repo name, with no owner prefix) used to be sent to
  // its canonical address with a 308 from here. On this route that redirect is
  // emitted twice during the on-demand render that creates a page: the first
  // visitor of any short slug got one malformed Location,
  // "/tool/owner--repo,/tool/owner--repo", which 404s, and Cloudflare then
  // cached it for five minutes. Later hits were fine, so the breakage landed
  // exactly on the people following an old bookmark or an outside link. Serve
  // the listing in place instead - one render, no Location to merge - and keep
  // the two addresses apart with the canonical link and a noindex below.
  const canonicalSlug = toolSlug(tool.github_url, tool.repo_name || name);

  const owner = ownerFromUrl(tool.github_url);
  const displayName = tool.repo_name || name;
  const [readme, pool] = await Promise.all([
    getReadme(repoPathFromUrl(tool.github_url)),
    getTopTools(60),
  ]);
  traceTool("tool-readme", {
    slug: name,
    chars: readme ? readme.length : 0,
    bytes: readme ? new TextEncoder().encode(readme).length : 0,
  });
  const related = relatedTools(tool, pool, 6);
  const toc = readme ? extractHeadings(readme) : [];
  const showToc = shouldShowToc(toc);
  const toolUrl = `https://trackmcp.com/tool/${encodeURIComponent(toolSlug(tool.github_url, tool.repo_name || name))}`;

  const faqs = [
    {
      q: `What is ${displayName}?`,
      a: tool.description
        ? `${displayName} is ${tool.description}`
        : `${displayName} is a Model Context Protocol (MCP) server listed in the TrackMCP directory.`,
    },
    {
      q: `How do I install ${displayName}?`,
      a: `Open the GitHub repository and follow its README. Most MCP servers are added to your client's MCP config, then called by your agent.`,
    },
    {
      q: `Is ${displayName} open source?`,
    a: `Yes, it is hosted on GitHub at ${tool.github_url}${
        tool.stars ? ` and has ${formatCount(tool.stars)} stars` : ""
      }.`,
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "@id": `${toolUrl}#software-application`,
        name: displayName,
        description: tool.description || `${displayName} is an MCP server listed in the TrackMCP directory.`,
        url: toolUrl,
        applicationCategory: "DeveloperTool",
        operatingSystem: "Cross-platform",
        provider: { "@id": "https://trackmcp.com/#organization" },
      },
      {
        "@type": "SoftwareSourceCode",
        name: displayName,
        description: tool.description || undefined,
        url: toolUrl,
        codeRepository: tool.github_url,
        programmingLanguage: tool.language || undefined,
        keywords: tool.topics?.join(", ") || undefined,
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "MCP Repository", item: "https://trackmcp.com/repository" },
          { "@type": "ListItem", position: 2, name: displayName, item: toolUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      {showToc && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(generateTocSchema(toc, toolUrl)) }}
        />
      )}
      <Nav />
      <main className="flex-1">
        <PageFrame>
          <div className="mx-auto max-w-4xl px-6 py-10">
            <Link
              href="/repository"
              className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-muted transition-colors hover:text-ink"
            >
              <ArrowLeft size={15} /> Back to directory
            </Link>

            <header className="mt-6 border-b border-line pb-8">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  {owner && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://github.com/${owner}.png?size=80`}
                      loading="lazy"
                      decoding="async"
                      alt={owner}
                      width={40}
                      height={40}
                      className="h-10 w-10 shrink-0 rounded-full border border-line bg-paper object-cover"
                    />
                  )}
                  <h1 className="truncate text-[30px] font-medium tracking-[-0.02em] text-ink sm:text-[36px]">
                    {displayName}
                  </h1>
                </div>
                <a
                  href={tool.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-ink px-3.5 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-black"
                >
                  <ExternalLink size={14} /> View on GitHub
                </a>
              </div>

              {tool.description && (
                <p className="mt-5 max-w-[70ch] text-[16px] leading-relaxed text-muted">
                  {tool.description}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-5 text-[13px]">
                <span className="inline-flex items-center gap-1.5 text-body">
                  <Star size={14} className="fill-amber-400 text-amber-400" />
                  <span className="font-medium">{formatCount(tool.stars || 0)} stars</span>
                </span>
                {tool.claimed_at ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-0.5 text-[12px] font-medium text-body">
                    <BadgeCheck size={14} className="text-brand" />
                    {tool.claimed_by_login ? `Claimed by @${tool.claimed_by_login}` : "Claimed"}
                  </span>
                ) : (
                  <Link
                    href={`/claim/${encodeURIComponent(canonicalSlug)}`}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted underline-offset-2 transition-colors hover:text-ink hover:underline"
                  >
                    Claim this listing
                  </Link>
                )}
                {tool.language && (
                  <span className="inline-flex items-center gap-1.5 text-muted">
                    <GitBranch size={14} /> {tool.language}
                  </span>
                )}
                {tool.category && (
                  <Link
                    href={`/category/${categorySlugSafe(tool.category)}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-0.5 text-[12px] font-medium text-body transition-colors hover:text-ink"
                  >
                    {tool.category}
                  </Link>
                )}
                {tool.last_updated && (
                  <span className="inline-flex items-center gap-1.5 text-muted">
                    <Calendar size={14} /> Updated {fmtDate(tool.last_updated)}
                  </span>
                )}
              </div>

              {tool.topics && tool.topics.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {tool.topics.map((t) => (
                    <span key={t} className="rounded-md bg-paper px-2 py-0.5 text-[11px] font-medium text-muted">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </header>

            {readme ? (
              <div className="mt-8">
                <h2 className="text-[20px] font-semibold text-ink">Documentation</h2>
                <div className={showToc ? "mt-4 gap-8 lg:grid lg:grid-cols-[1fr_240px]" : "mt-4"}>
                  <div className="min-w-0 lg:order-1">
                    <MarkdownRenderer content={readme} githubUrl={tool.github_url} />
                  </div>
                  {showToc && (
                    <aside className="order-2 hidden lg:block">
                      <div className="sticky top-24">
                        <TableOfContents items={toc} />
                      </div>
                    </aside>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-8 text-[14.5px] text-muted">
                No README could be loaded. View the project on GitHub for full documentation.
              </p>
            )}

            {/* FAQ */}
            <section className="mt-12 border-t border-line pt-8">
              <h2 className="text-[20px] font-semibold text-ink">Frequently asked questions</h2>
              <div className="mt-4 flex flex-col gap-3">
                {faqs.map((f) => (
                  <div key={f.q} className="rounded-xl border border-line bg-white p-4">
                    <h3 className="text-[14.5px] font-medium text-ink">{f.q}</h3>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{f.a}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* related */}
            {related.length > 0 && (
              <section className="mt-12 border-t border-line pt-8">
                <h2 className="text-[20px] font-semibold text-ink">Related MCP tools</h2>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {related.map((t) => (
                    <ToolCard
                      key={t.id}
                      name={t.repo_name || "Unknown"}
                      description={t.description || ""}
                      stars={t.stars || 0}
                      githubUrl={t.github_url}
                      language={t.language || undefined}
                      topics={t.topics || undefined}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* product nudge */}
            <div className="mt-12 flex flex-col items-start justify-between gap-3 rounded-2xl border border-line bg-paper p-5 sm:flex-row sm:items-center">
              <p className="text-[14.5px] text-body">
                <span className="font-medium text-ink">Run your own MCP server?</span> See who uses it and what to fix.
              </p>
              <Link
                href="/features"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line-strong bg-white px-4 py-2 text-[13.5px] font-medium text-ink transition-colors hover:bg-paper"
              >
                Measure it with TrackMCP <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </PageFrame>
      </main>
      <Footer />
    </>
  );
}

function categorySlugSafe(id: string) {
  return id
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
