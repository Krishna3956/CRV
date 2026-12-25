import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight, Terminal, Braces, Plug, SlidersHorizontal, Activity, Check, ShieldCheck, Code2, LockKeyhole } from "lucide-react";
import {
  DocsShell,
  DocTitle,
  DocLead,
  DocSection,
  Para,
  Code,
  Inline,
} from "@/components/DocsShell";

export const metadata: Metadata = pageMeta({
  title: "Docs | TrackMCP",
  description:
    "Get up and running with TrackMCP in minutes. Install the SDK, wrap your server, and start seeing analytics.",
  path: "/docs",
});

const cards = [
  { icon: Terminal, t: "TypeScript SDK", d: "Wrap a Node MCP server in one line.", href: "/docs/typescript" },
  { icon: Terminal, t: "CLI proxy", d: "Launch a bounded local stdio observer without changing your server.", href: "/docs/cli" },
  { icon: Braces, t: "Python SDK", d: "Wrap a Python MCP server and capture calls, sessions, and clients.", href: "/docs/python" },
  { icon: Code2, t: "Go SDK", d: "Capture bounded events from Go MCP middleware and flush on shutdown.", href: "/docs/go" },
  { icon: Code2, t: ".NET SDK", d: "Capture fail-open events from ASP.NET and .NET MCP middleware.", href: "/docs/dotnet" },
  { icon: Plug, t: "REST API", d: "Query your own metrics programmatically.", href: "/docs/api" },
  { icon: SlidersHorizontal, t: "Configuration", d: "Every option, event, and metric.", href: "/docs/reference" },
  { icon: Activity, t: "OpenTelemetry", d: "Configure bounded OTLP/HTTP JSON or protobuf metadata.", href: "/docs/opentelemetry" },
  { icon: LockKeyhole, t: "Authentication & OAuth", d: "Understand dashboard keys, MCP OAuth, and rate-limit boundaries.", href: "/docs/authentication" },
  { icon: Activity, t: "MCP protocol support", d: "See the 2026-07-28 compatibility boundary, legacy support, and transport coverage.", href: "/docs/protocol" },
];

export default function DocsPage() {
  return (
    <DocsShell active="/docs">
      <DocTitle eyebrow="Docs">Get started with TrackMCP</DocTitle>
      <DocLead>
        TrackMCP is the observability layer for MCP servers. Add it at the server
        boundary, keep your tools unchanged, and turn protocol traffic into usage,
        reliability, and outcome signals.
      </DocLead>
      <DocSection id="quickstart" title="Quickstart">
        <Para>
          The fastest path is terminal-first: run <Inline>npx @trackmcp/cli init</Inline>.
          It installs the SDK if needed, reuses an existing key, or opens the browser
          approval flow only when no key is configured. After approval it writes the key
          locally and prints the next server snippet. The npm package itself remains
          intentionally silent and never opens a browser during installation.
          The CLI and SDK are versioned independently: the current CLI is 0.1.17 and the
          current TypeScript SDK is 0.1.28; the one-command setup always uses the latest
          published CLI unless you intentionally pin a version. Source fixes are grouped
          into reviewed release trains; a small dashboard or documentation change does
          not consume an npm or PyPI version. Package publication is reserved for a
          coherent SDK/CLI/Python milestone, with clean consumer and provenance checks,
          while urgent security or production fixes may be released independently.
        </Para>
        <Code eventName="install_command_copied" eventProperties={{ language: "shell", package: "@trackmcp/cli" }}>{`# TypeScript / Node.js (one command)
npx @trackmcp/cli init
# Remote setup: npx @trackmcp/cli init --no-browser
# Restricted environment: npx @trackmcp/cli init --no-install
# Diagnostics: npx @trackmcp/cli doctor
# Manual fallback: open /signup on this documentation origin`}</Code>
        <Para>
          The command above is the TypeScript/Node.js activation path. Next, add the
          wrapper that matches the language of your server.
        </Para>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-faint">TypeScript / Node.js wrapper</p>
        <Code>{`import { withTrackMCP } from "@trackmcp/sdk";
import { server } from "./mcp";

export default withTrackMCP(server, {
  apiKey: process.env.TRACKMCP_KEY,
  service: "acme-mcp-server",
  environment: "production",
  server_version: "2026.10.26", // bounded release metadata (optional)
  sdk_version: "0.1.28",         // reviewed SDK release metadata (optional)
  deployment_id: "deploy-42",    // bounded release metadata (optional)
});`}</Code>
        <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-[0.08em] text-faint">Python activation and wrapper</p>
        <Code>{`# Python
python3 -m pip install trackmcp
trackmcp init
# Remote or CI setup:
trackmcp init --no-browser
# Diagnostics:
trackmcp doctor

import os
from mcp.server.mcpserver import MCPServer
from trackmcp import with_trackmcp

server = MCPServer("acme-mcp-server")
app = with_trackmcp(
    server,
    api_key=os.environ["TRACKMCP_KEY"],
    service="acme-mcp-server",
    environment="production",
)`}</Code>
        <Para>
          A plain <Inline>pip install trackmcp</Inline> pulls the current MCP SDK, which is 2.x, where the server class is <Inline>MCPServer</Inline>. If your server still imports <Inline>FastMCP</Inline> from the 1.x line, install <Inline>{`python3 -m pip install "trackmcp[fastmcp]"`}</Inline>, which pins the SDK below 2, and keep your existing import.
        </Para>
        <Para>
          Python follows the same terminal-first activation path through <Inline>trackmcp init</Inline>; do not paste the TypeScript wrapper into a Python server.
          The SDK and CLI remain separate packages: install the Python package with your
          package manager, then use the printed key in the process that runs your server.
        </Para>
        <Para>
          Release labels are metadata only; they do not identify a customer or assert deployment health.
        </Para>
        <Para>
          That&apos;s the whole setup. The wrapper observes the MCP protocol layer and
          tool calls without changing your tool implementations. Errors returned
          inside a successful <Inline>200 OK</Inline> are preserved in the captured
          result.
        </Para>
        <Para>
          When <Inline>npx</Inline> asks to download the CLI, confirm the prompt or use{" "}
          <Inline>npx --yes @trackmcp/cli init</Inline> in automation. After the browser
          approval, restart the server and make one real tool call; a successful key
          exchange alone does not create dashboard telemetry.
        </Para>
      </DocSection>

      <div className="mb-8 rounded-xl border border-brand/20 bg-brand-soft/35 px-4 py-3 text-sm leading-relaxed text-body">
        TrackMCP observes what your MCP server sees: clients, tools, protocol events,
        redacted payloads, latency, errors, and explicit workflow outcomes. It does not
        see a host&apos;s private model turn unless you add a separate client-side integration.
      </div>

      <DocSection id="how-it-works" title="How TrackMCP works">
        <Para>
          MCP clients first initialize a connection and discover the server catalog.
          They then call tools, receive results, and may retry or stop. TrackMCP
          observes this lifecycle at the server boundary and sends small batched
          telemetry events to your workspace.
        </Para>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["1", "Observe", "Capture protocol methods, tool calls, sessions, clients, and errors."],
            ["2", "Protect", "Redact sensitive paths in your process before telemetry leaves your server."],
            ["3", "Explain", "Group events into traces and actionable signals in the dashboard."],
          ].map(([number, title, body]) => (
            <div key={title} className="rounded-xl border border-line bg-white p-4">
              <span className="font-mono text-xs text-brand">{number}</span>
              <h3 className="mt-3 text-sm font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{body}</p>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection title="Choose your integration">
        <Para>
          Use the SDK that matches the language of the process hosting your MCP
          server. The wrapper is additive: it records telemetry without changing
          tool definitions or the responses your clients receive.
        </Para>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/docs/typescript" className="rounded-xl border border-line bg-white p-4 hover:border-line-strong">
            <span className="flex items-center gap-2 text-sm font-medium text-ink"><Terminal size={16} className="text-brand" /> TypeScript / Node.js</span>
            <p className="mt-2 text-xs leading-relaxed text-muted">For MCP servers running in Node.js. Install the published npm package and wrap your server.</p>
          </Link>
          <Link href="/docs/python" className="rounded-xl border border-line bg-white p-4 hover:border-line-strong">
            <span className="flex items-center gap-2 text-sm font-medium text-ink"><Braces size={16} className="text-brand" /> Python</span>
            <p className="mt-2 text-xs leading-relaxed text-muted">For Python MCP servers. Install the published package and wrap your server object.</p>
          </Link>
          <Link href="/docs/go" className="rounded-xl border border-line bg-white p-4 hover:border-line-strong">
            <span className="flex items-center gap-2 text-sm font-medium text-ink"><Code2 size={16} className="text-brand" /> Go</span>
            <p className="mt-2 text-xs leading-relaxed text-muted">Use the reviewed source package at the middleware or transport boundary.</p>
          </Link>
          <Link href="/docs/dotnet" className="rounded-xl border border-line bg-white p-4 hover:border-line-strong">
            <span className="flex items-center gap-2 text-sm font-medium text-ink"><Code2 size={16} className="text-brand" /> .NET</span>
            <p className="mt-2 text-xs leading-relaxed text-muted">Reference the reviewed project from an ASP.NET or .NET MCP server.</p>
          </Link>
          <Link href="/docs/opentelemetry" className="rounded-xl border border-line bg-white p-4 hover:border-line-strong">
            <span className="flex items-center gap-2 text-sm font-medium text-ink"><Activity size={16} className="text-brand" /> OpenTelemetry</span>
            <p className="mt-2 text-xs leading-relaxed text-muted">Use the bounded OTLP/HTTP JSON receiver when your collector is already in place.</p>
          </Link>
        </div>
      </DocSection>

      <DocSection id="verify-data" title="Verify your first event">
        <Para>
          After starting the instrumented server, make one real tool call from your
          MCP client. Return to the dashboard and choose Check for server activity. A successful
          connection shows an event, a session, the discovered catalog, and the
          client name when the client provides one.
        </Para>
        <div className="rounded-xl border border-brand/20 bg-brand-soft/40 p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-ink"><Check size={16} className="text-brand" /> What success looks like</p>
          <p className="mt-2 text-sm leading-relaxed text-body">The dashboard changes from the sample workspace to your live workspace. If it does not, check that the key belongs to this workspace, the server can reach the ingest URL, and the process has made a tool call.</p>
        </div>
      </DocSection>

      <DocSection title="Privacy and failure behavior">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-white p-4"><ShieldCheck size={18} className="text-brand" /><h3 className="mt-3 text-sm font-semibold text-ink">Redaction happens locally</h3><p className="mt-1.5 text-xs leading-relaxed text-muted">Payloads default to bounded redacted mode. Use metadata mode to omit arguments/results, or configure explicit rules before the batch leaves your process.</p></div>
          <div className="rounded-xl border border-line bg-white p-4"><Plug size={18} className="text-brand" /><h3 className="mt-3 text-sm font-semibold text-ink">Telemetry is fail-open</h3><p className="mt-1.5 text-xs leading-relaxed text-muted">If TrackMCP is unavailable, the SDK requeues telemetry and does not block the MCP call.</p></div>
        </div>
      </DocSection>

      <DocSection id="troubleshooting" title="Troubleshooting">
        <div className="space-y-3">
          {[
            ["No data appears", "Confirm TRACKMCP_KEY is set in the same process that runs the MCP server, then make a fresh tool call."],
            ["Invalid or revoked API key", "Generate a new key in the signed-in workspace and restart the server after updating the environment."],
            ["The install command fails", "Use Node.js 18 or newer for TypeScript, or Python 3.9 or newer for Python. Confirm the package name exactly."],
          ].map(([title, body]) => <div key={title} className="rounded-xl border border-line bg-white p-4"><h3 className="text-sm font-medium text-ink">{title}</h3><p className="mt-1 text-sm leading-relaxed text-muted">{body}</p></div>)}
        </div>
      </DocSection>

      <DocSection title="Explore">
        <div className="grid gap-3 sm:grid-cols-2">
          {cards.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="group flex items-start gap-3.5 rounded-xl border border-line bg-white p-4 transition-colors hover:border-line-strong"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-paper">
                <c.icon size={17} className="text-brand" />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-[14.5px] font-medium text-ink">
                  {c.t}
                  <ArrowRight size={13} className="text-faint transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{c.d}</span>
              </span>
            </Link>
          ))}
        </div>
      </DocSection>
    </DocsShell>
  );
}
