import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PageFrame } from "@/components/PageFrame";
import { Reveal } from "@/components/Reveal";
import { breadcrumbJsonLd, pageMeta, serializeJsonLd, SITE_URL } from "@/lib/seo";

const PAGE_PATH = "/mcp-server";
const ENDPOINT = "https://trackmcp.com/api/mcp";
const DESCRIPTION =
  "The TrackMCP MCP server answers questions about your own MCP analytics from inside Claude Code, Cursor, Codex or any remote MCP client: which tools fail, which are never called, who connects, and whether work finishes.";

export const metadata: Metadata = pageMeta({
  title: "TrackMCP MCP server: your MCP analytics inside Claude, Cursor and Codex",
  description: DESCRIPTION,
  path: PAGE_PATH,
});

const facts = [
  ["Read-only", "It reads analytics. It never writes, deploys or changes a listing."],
  ["One workspace per token", "A token reads the workspace that issued it and nothing else."],
  ["90 days of history", "The same retention rules as the dashboard."],
  ["No key to copy", "The client signs in through the browser and keeps its own token."],
];

const tools = [
  {
    name: "failing_tools",
    question: "What is failing right now?",
    returns:
      "The tools ranked by failed calls in the window, with the error counts your workspace already records, plus overall call and error totals.",
    days: 7,
  },
  {
    name: "unused_tools",
    question: "What does my server advertise that nobody calls?",
    returns:
      "The tools that were advertised and never called in the window, with adoption breadth across the tools that were used.",
    days: 30,
  },
  {
    name: "clients_calling",
    question: "Which clients are connecting, and how many people are active?",
    returns:
      "The MCP clients and versions that connected, with a summary of distinct active accounts.",
    days: 30,
  },
  {
    name: "workflow_completion",
    question: "Does started work actually finish?",
    returns:
      "The completion rate and where it came from, the funnel, how well calls are correlated into workflows, and the recent workflows themselves.",
    days: 7,
  },
  {
    name: "what_changed",
    question: "What changed this week?",
    returns:
      "Day-by-day activity for the window, journey activity, and the product's own insights for the same period.",
    days: 14,
  },
];

const clients = [
  {
    name: "Claude Code",
    line: `claude mcp add --transport http trackmcp ${ENDPOINT}`,
    note: "Approve the connection in the browser when Claude opens it.",
  },
  {
    name: "Codex",
    line: `codex mcp add trackmcp --url ${ENDPOINT}
codex mcp login trackmcp`,
    note: "The second line starts the sign-in.",
  },
  {
    name: "Cursor and other remote MCP clients",
    line: ENDPOINT,
    note: "Add it as a remote MCP server URL and sign in when the client asks. No key to paste.",
  },
];

const prompts = [
  "Which of my MCP tools failed most in the last seven days, and what were the errors?",
  "Which tools do I advertise that nobody has called this month?",
  "Which clients are connecting to my server, and how many accounts are actually active?",
  "What share of the workflows people started last week actually finished?",
  "What changed in my server's usage over the last two weeks?",
  "Give me one thing to fix first, based on the errors this week.",
];

const faqs = [
  {
    q: "What is the TrackMCP MCP server?",
    a: "It is TrackMCP's own Model Context Protocol server. It exposes your TrackMCP workspace analytics as five read-only tools, so an MCP client such as Claude Code, Cursor or Codex can answer questions about your MCP server without you opening the dashboard.",
  },
  {
    q: "How do I add TrackMCP to Claude Code?",
    a: `Run "claude mcp add --transport http trackmcp ${ENDPOINT}" and approve the connection in the browser. Claude Code then lists the five TrackMCP tools next to your own.`,
  },
  {
    q: "Does it need an API key?",
    a: "No key to copy. The client signs in through the browser and keeps a token for that workspace. You can revoke the token from account settings, and the client stops working immediately.",
  },
  {
    q: "Does it work with Cursor?",
    a: `Yes. Add ${ENDPOINT} as a remote MCP server URL in Cursor and sign in when it asks. Any client that supports remote MCP servers over HTTP can connect the same way.`,
  },
  {
    q: "Is it read-only?",
    a: "Yes. The five tools only read analytics. Nothing in the server writes to your workspace, changes a listing, or touches your MCP server itself.",
  },
  {
    q: "Which data can it see?",
    a: "Only the workspace that issued the token: tool calls, errors, advertised tools, clients and versions, workflows, and the timeline your account already records. A token cannot read another workspace.",
  },
  {
    q: "How much history can I ask about?",
    a: "Every tool takes one optional argument, days, from 1 to 90. Each tool has its own default window: failing_tools and workflow_completion use 7 days, clients_calling and unused_tools use 30, and what_changed uses 14.",
  },
  {
    q: "How is this different from the MCP servers listed in the TrackMCP directory?",
    a: "The directory lists other people's MCP servers. This page is about TrackMCP's own server, which reports on your TrackMCP analytics. If you want to find a server to connect, browse the directory instead.",
  },
];

const softwareJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "@id": `${SITE_URL}${PAGE_PATH}#software`,
  name: "TrackMCP MCP server",
  alternateName: "Track MCP server",
  applicationCategory: "DeveloperApplication",
  applicationSubCategory: "Model Context Protocol server",
  operatingSystem: "Any",
  url: `${SITE_URL}${PAGE_PATH}`,
  description: DESCRIPTION,
  featureList: tools.map((tool) => `${tool.name}: ${tool.question}`),
  isPartOf: { "@id": `${SITE_URL}/#website` },
  publisher: { "@id": `${SITE_URL}/#organization` },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": `${SITE_URL}${PAGE_PATH}#faq`,
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.q,
    acceptedAnswer: { "@type": "Answer", text: faq.a },
  })),
};

export default function McpServerPage() {
  const breadcrumbSchema = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "MCP server", path: PAGE_PATH },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd([softwareJsonLd, faqJsonLd, breadcrumbSchema]) }}
      />
      <Nav />
      <main className="flex-1">
        <PageFrame>
          <section className="relative overflow-hidden border-b border-line">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[500px] bg-[radial-gradient(54%_40%_at_50%_-8%,rgba(22,163,74,0.09),transparent_72%)]" />
            <div className="relative mx-auto max-w-4xl px-6 pb-14 pt-14 sm:pb-16 sm:pt-20">
              <Reveal>
                <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-faint">
                  <span>MCP server</span>
                  <span aria-hidden>·</span>
                  <span>Read-only</span>
                  <span aria-hidden>·</span>
                  <span>Works in Claude Code, Cursor and Codex</span>
                </div>
                <h1 className="mt-4 max-w-[22ch] text-[40px] font-medium leading-[1.04] tracking-[-0.04em] text-ink sm:text-[56px]">
                  Ask your MCP analytics from inside the client you already use
                </h1>
                <p className="mt-6 max-w-[62ch] text-[17px] leading-relaxed text-muted">
                  TrackMCP records what happens on every call to your MCP server. Its own MCP
                  server puts that data where you work, so &ldquo;which of my tools failed this
                  week&rdquo; is a question you ask Claude or Cursor, not a dashboard you open.
                </p>
                <pre className="mt-8 overflow-x-auto rounded-xl bg-ink px-4 py-3 font-mono text-[13px] text-white/90">
                  <code>{`claude mcp add --transport http trackmcp ${ENDPOINT}`}</code>
                </pre>
                <div className="mt-6 flex flex-wrap items-center gap-4 text-[14px]">
                  <Link href="/signup" className="inline-flex items-center gap-1.5 font-medium text-brand-strong hover:underline">
                    Start with TrackMCP <ArrowRight size={15} />
                  </Link>
                  <Link href="/docs/mcp" className="text-muted underline transition-colors hover:text-ink">
                    Full documentation
                  </Link>
                </div>
              </Reveal>
            </div>
          </section>

          <section className="mx-auto max-w-4xl px-6 py-14">
            <dl className="grid gap-6 sm:grid-cols-2">
              {facts.map(([term, detail]) => (
                <div key={term} className="rounded-2xl border border-line bg-white p-5">
                  <dt className="text-[15px] font-medium text-ink">{term}</dt>
                  <dd className="mt-1.5 text-[14px] leading-relaxed text-muted">{detail}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="mx-auto max-w-4xl px-6 pb-14">
            <h2 className="text-[26px] font-medium tracking-[-0.02em] text-ink">The five tools</h2>
            <p className="mt-3 max-w-[62ch] text-[15.5px] leading-relaxed text-muted">
              Every tool takes one optional argument, <code className="rounded bg-mist px-1.5 py-0.5 text-[13.5px] text-ink">days</code>,
              from 1 to 90. Each has its own default window, shown below.
            </p>
            <div className="mt-8 space-y-4">
              {tools.map((tool) => (
                <div key={tool.name} className="rounded-2xl border border-line bg-white p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <code className="text-[15px] font-semibold text-ink">{tool.name}</code>
                    <span className="text-[12.5px] text-faint">default {tool.days} days</span>
                  </div>
                  <p className="mt-2 text-[15.5px] font-medium text-ink">{tool.question}</p>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{tool.returns}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="border-y border-line bg-paper">
            <div className="mx-auto max-w-4xl px-6 py-14">
              <h2 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Connect it in one line</h2>
              <div className="mt-8 space-y-6">
                {clients.map((client) => (
                  <div key={client.name}>
                    <h3 className="text-[15px] font-medium text-ink">{client.name}</h3>
                    <pre className="mt-2 overflow-x-auto rounded-xl bg-ink px-4 py-3 font-mono text-[13px] text-white/90">
                      <code>{client.line}</code>
                    </pre>
                    <p className="mt-2 text-[14px] text-muted">{client.note}</p>
                  </div>
                ))}
              </div>
              <p className="mt-8 text-[14px] leading-relaxed text-muted">
                A client with no token gets a 401 that points at our discovery document, which is
                how it knows to start the browser sign-in instead of failing blind. Revoke a token
                in account settings and that client stops working immediately.
              </p>
            </div>
          </section>

          <section className="mx-auto max-w-4xl px-6 py-14">
            <h2 className="text-[26px] font-medium tracking-[-0.02em] text-ink">What you can ask it</h2>
            <ul className="mt-6 space-y-3">
              {prompts.map((prompt) => (
                <li key={prompt} className="rounded-xl border border-line bg-white px-5 py-3.5 text-[15px] text-ink">
                  {prompt}
                </li>
              ))}
            </ul>
          </section>

          <section className="border-t border-line bg-paper">
            <div className="mx-auto max-w-4xl px-6 py-14">
              <h2 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Questions people ask</h2>
              <dl className="mt-8 space-y-7">
                {faqs.map((faq) => (
                  <div key={faq.q}>
                    <dt className="text-[16px] font-medium text-ink">{faq.q}</dt>
                    <dd className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-muted">{faq.a}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <section className="mx-auto max-w-4xl px-6 py-14">
            <div className="rounded-2xl border border-line bg-white p-8">
              <h2 className="text-[22px] font-medium text-ink">Keep going</h2>
              <div className="mt-4 grid gap-3 text-[15px] sm:grid-cols-2">
                <Link href="/docs/mcp" className="text-brand-strong hover:underline">
                  MCP server documentation
                </Link>
                <Link href="/mcp-server-analytics" className="text-brand-strong hover:underline">
                  What TrackMCP measures
                </Link>
                <Link href="/repository" className="text-brand-strong hover:underline">
                  Browse MCP servers to connect
                </Link>
                <Link href="/pricing" className="text-brand-strong hover:underline">
                  Pricing
                </Link>
              </div>
            </div>
          </section>
        </PageFrame>
      </main>
      <Footer />
    </>
  );
}
