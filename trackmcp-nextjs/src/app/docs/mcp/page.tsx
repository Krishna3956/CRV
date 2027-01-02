import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { DocsShell, DocTitle, DocLead, DocSection, Para, Code, Inline, DocsNextSteps } from "@/components/DocsShell";

export const metadata: Metadata = pageMeta({
  title: "MCP server | TrackMCP Docs",
  description:
    "Ask your own MCP analytics from inside Claude or Cursor: which tools fail, which are never called, who is calling, and whether work finishes.",
  path: "/docs/mcp",
});

export default function McpDocsPage() {
  return <DocsShell active="/docs/mcp">
    <DocTitle eyebrow="MCP server">TrackMCP, inside your client</DocTitle>
    <DocLead>
      TrackMCP watches your MCP server and records what happens on every call. This
      server puts that same data inside the tool you already work in, so you can ask
      &quot;which of my tools failed this week&quot; without opening a dashboard.
    </DocLead>
    <DocsNextSteps nativeHref="/docs/authentication" />

    <DocSection title="What this is">
      <Para>
        The TrackMCP MCP server answers questions about your own workspace. It is
        read-only, it reads only the workspace that owns the token you connect with,
        and it never writes.
      </Para>
      <Para>
        The public page, <Inline>/mcp-server</Inline>, is the short version: what the
        five tools return, one-line setup for each client, and the questions people
        actually ask. This page is the reference.
      </Para>
    </DocSection>

    <DocSection title="Connect it">
      <Para>Claude Code:</Para>
      <Code>{`claude mcp add --transport http trackmcp https://trackmcp.com/api/mcp`}</Code>
      <Para>Codex:</Para>
      <Code>{`codex mcp add trackmcp --url https://trackmcp.com/api/mcp
codex mcp login trackmcp`}</Code>
      <Para>
        Cursor and other clients that accept a remote MCP server URL: point them at{" "}
        <Inline>https://trackmcp.com/api/mcp</Inline> and sign in when they ask. Either
        way you approve the connection in a browser. There is no key to copy.
      </Para>
    </DocSection>

    <DocSection title="The five tools">
      <Para>
        <Inline>failing_tools</Inline>: what is failing right now, with the error
        counts you already record.
      </Para>
      <Para>
        <Inline>unused_tools</Inline>: what the server advertises that nobody calls.
      </Para>
      <Para>
        <Inline>clients_calling</Inline>: which clients and versions connect, and how
        many accounts are active.
      </Para>
      <Para>
        <Inline>workflow_completion</Inline>: whether work finishes, with the completion
        rate, the funnel and recent workflows.
      </Para>
      <Para>
        <Inline>what_changed</Inline>: day-by-day activity for the window, plus the
        product&apos;s own insights.
      </Para>
      <Para>
        Every tool takes one optional argument, <Inline>days</Inline>, between 1 and 90.
        Each tool has its own default window: <Inline>failing_tools</Inline> and{" "}
        <Inline>workflow_completion</Inline> use 7 days, <Inline>unused_tools</Inline> and{" "}
        <Inline>clients_calling</Inline> use 30, and <Inline>what_changed</Inline> uses 14.
      </Para>
    </DocSection>

    <DocSection title="Authentication">
      <Para>
        The server is protected. A client connects, then the person approves it in the
        browser and the client gets a token for that workspace. Revoke it any time from
        account settings; the token is an API key for that workspace, so revoking it
        there stops the client immediately.
      </Para>
      <Para>
        A client that has no token gets a 401 pointing at our discovery documents, which
        is how it knows to start the sign-in instead of failing blind.
      </Para>
    </DocSection>

    <DocSection title="Limits">
      <Para>
        Read-only. One workspace per token. Ninety days of history at most, and the same
        retention rules as the dashboard.
      </Para>
    </DocSection>
  </DocsShell>;
}
