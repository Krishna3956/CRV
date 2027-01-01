import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PageFrame } from "@/components/PageFrame";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/Button";
import { breadcrumbJsonLd, pageMeta, serializeJsonLd, SITE_URL } from "@/lib/seo";

const PAGE_PATH = "/where-to-submit-your-mcp-server";
const DESCRIPTION =
  "The directories that list MCP servers, what each one needs from you, and the order that gets a new server in front of builders fastest.";

export const metadata: Metadata = pageMeta({
  title: "Where to submit your MCP server | TrackMCP",
  description: DESCRIPTION,
  path: PAGE_PATH,
});

const steps = [
  {
    number: "1",
    title: "The official MCP registry (do this first)",
    body: "The registry at registry.modelcontextprotocol.io is the upstream that several other directories read from. You publish with a server.json describing your server and the mcp-publisher CLI, and the name comes back namespaced to your GitHub account (for example io.github.you/yourserver).",
    need: "A public server URL or a package, and a server.json that matches your published version.",
    commands: ["mcp-publisher init", "mcp-publisher login github", "mcp-publisher publish"],
    href: "https://registry.modelcontextprotocol.io/",
    linkLabel: "Open the registry",
  },
  {
    number: "2",
    title: "PulseMCP",
    body: "PulseMCP takes a catalog submission and processes it. Its submit page asks you to point them at your catalog rather than fill in one server at a time, and it runs its own MCP server if you would rather query the directory programmatically.",
    href: "https://www.pulsemcp.com/",
    linkLabel: "Open PulseMCP",
  },
  {
    number: "3",
    title: "Glama",
    body: "Glama runs a large registry with per-server quality and maintenance grades, and it surfaces license and tool listings on each server page. Being present there gets you a page with your tools on it, which is what answer engines quote.",
    href: "https://glama.ai/mcp/servers",
    linkLabel: "Open Glama",
  },
  {
    number: "4",
    title: "mcp.so",
    body: "mcp.so is a discovery site with featured and hand-picked sections. A plain listing is enough to start.",
    href: "https://mcp.so/",
    linkLabel: "Open mcp.so",
  },
  {
    number: "5",
    title: "Smithery - not a self-serve target any more",
    body: "Smithery shut its proxy, CLI and publish flow down in October 2026 and is now a curated directory. There is no form to fill in; inclusion is by hand or by their own ingest. Do not plan a submission here.",
  },
  {
    number: "6",
    title: "The awesome list",
    body: "The awesome-mcp-servers list is a GitHub README with tens of thousands of stars. A pull request adding one line is still the cheapest way to be seen by people who read lists rather than directories.",
    href: "https://github.com/punkpeye/awesome-mcp-servers",
    linkLabel: "Open the list",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Article",
  "@id": `${SITE_URL}${PAGE_PATH}#article`,
  headline: "Where to submit your MCP server",
  description: DESCRIPTION,
  url: `${SITE_URL}${PAGE_PATH}`,
  isPartOf: { "@id": `${SITE_URL}/#website` },
  about: { "@type": "Thing", name: "Model Context Protocol server directories" },
};

export default function WhereToSubmitPage() {
  const breadcrumbSchema = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "MCP Repository", path: "/repository" },
    { name: "Where to submit your MCP server", path: PAGE_PATH },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd([jsonLd, breadcrumbSchema]) }}
      />
      <Nav />
      <main className="flex-1">
        <PageFrame>
          <section className="relative overflow-hidden border-b border-line">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[500px] bg-[radial-gradient(54%_40%_at_50%_-8%,rgba(22,163,74,0.09),transparent_72%)]" />
            <div aria-hidden className="bg-squares dots-mask-top pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-70" />
            <div className="relative mx-auto max-w-4xl px-6 pb-14 pt-14 sm:pb-16 sm:pt-20">
              <Reveal>
                <Link href="/repository" className="text-[13px] font-medium text-brand-strong hover:underline">
                  MCP Repository
                </Link>
                <div className="mt-5 flex flex-wrap items-center gap-2 text-[12.5px] text-faint">
                  <span>Discovery guide</span>
                  <span aria-hidden>·</span>
                  <span>Last verified January 1, 2027</span>
                </div>
                <h1 className="mt-4 max-w-[19ch] text-[40px] font-medium leading-[1.04] tracking-[-0.04em] text-ink sm:text-[58px]">
                  Where to submit your MCP server
                </h1>
                <p className="mt-5 max-w-[65ch] text-[17px] leading-[1.6] text-muted sm:text-[19px]">
                  The places that actually get read, what each one needs from you, and the order that gets a new
                  server in front of builders fastest.
                </p>
                <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                  <Button href="/submit-mcp" variant="brand" size="lg">
                    Submit your MCP server to TrackMCP <ArrowRight size={16} />
                  </Button>
                  <Link href="/repository" className="inline-flex items-center gap-1.5 px-2 py-2 text-[14px] font-medium text-brand-strong hover:underline">
                    Browse the directory <ArrowRight size={15} />
                  </Link>
                </div>
              </Reveal>
            </div>
          </section>

          <section className="border-b border-line bg-mist">
            <div className="mx-auto max-w-3xl px-6 py-14 sm:py-16">
              <Reveal>
                <h2 className="text-[30px] font-medium leading-[1.1] tracking-[-0.02em] text-ink sm:text-[36px]">
                  Why the order matters
                </h2>
                <p className="mt-4 text-[16.5px] leading-[1.6] text-muted">
                  A new MCP server is invisible until something indexes it. Most directories read from the official
                  registry, so publishing there once does more than a dozen manual submissions. Do them in this
                  order.
                </p>
              </Reveal>
            </div>
          </section>

          <section className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
            <ol className="space-y-10">
              {steps.map((step) => (
                <li key={step.number} className="border-b border-line pb-10 last:border-b-0 last:pb-0">
                  <Reveal>
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-[13px] text-brand">{step.number}</span>
                      <h2 className="text-[24px] font-medium leading-[1.15] tracking-[-0.02em] text-ink sm:text-[28px]">
                        {step.title}
                      </h2>
                    </div>
                    <p className="mt-3 text-[16px] leading-[1.65] text-muted">{step.body}</p>
                    {step.need ? (
                      <p className="mt-3 text-[14.5px] leading-[1.6] text-ink">
                        <span className="font-semibold">What you need:</span> {step.need}
                      </p>
                    ) : null}
                    {step.commands ? (
                      <pre className="mt-4 overflow-x-auto rounded-lg border border-line bg-white p-3 font-mono text-[12.5px] leading-relaxed text-ink">
                        {step.commands.join("\n")}
                      </pre>
                    ) : null}
                    {step.href ? (
                      <a
                        href={step.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-brand-strong hover:underline"
                      >
                        {step.linkLabel} <ExternalLink size={14} />
                      </a>
                    ) : null}
                  </Reveal>
                </li>
              ))}
            </ol>
          </section>

          <section className="border-y border-line bg-paper">
            <div className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
              <Reveal>
                <h2 className="text-[30px] font-medium leading-[1.1] tracking-[-0.02em] text-ink sm:text-[36px]">
                  After you are listed
                </h2>
                <p className="mt-4 text-[16.5px] leading-[1.6] text-muted">
                  A listing is not a product surface. Two things matter more than the listing itself: a server card
                  at <code className="rounded bg-mist px-1.5 py-0.5 font-mono text-[13.5px]">/.well-known/mcp/server-card.json</code>{" "}
                  so clients and crawlers can read your tools without a scan, and analytics on the server so you can
                  see which clients actually connect and which tools nobody calls.
                </p>
                <p className="mt-4 text-[16.5px] leading-[1.6] text-muted">
                  That second part is what TrackMCP does. If you have an MCP server and no idea whether anyone uses
                  it, submit it and you get a listing page with per-tool call and error counts.
                </p>
                <div className="mt-8">
                  <Button href="/submit-mcp" variant="brand" size="lg">
                    Submit your MCP server <ArrowRight size={16} />
                  </Button>
                </div>
              </Reveal>
            </div>
          </section>

          <section className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
            <Reveal>
              <h2 className="text-[26px] font-medium leading-[1.15] tracking-[-0.02em] text-ink sm:text-[30px]">
                The short version
              </h2>
              <ul className="mt-5 space-y-3 text-[16px] leading-[1.6] text-muted">
                <li>Registry first, because the others read it.</li>
                <li>PulseMCP, Glama and mcp.so next, in any order.</li>
                <li>Skip Smithery.</li>
                <li>Then a server card, then analytics.</li>
              </ul>
            </Reveal>
          </section>
        </PageFrame>
      </main>
      <Footer />
    </>
  );
}
