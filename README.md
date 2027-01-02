# TrackMCP

Read-only analytics for your own MCP server: which tools fail, which are never
called, which clients connect, whether workflows complete, and what changed.

TrackMCP records what happens on every call to your MCP server. This server puts
that same data inside the tool you already work in, so you can ask "which of my
tools failed this week" without opening a dashboard. It reads only your own
workspace and it never writes.

- Website: https://trackmcp.com
- MCP endpoint: https://trackmcp.com/api/mcp
- Registry name: `io.github.Krishna3956/trackmcp`

## Connect it

Claude Code:

```bash
claude mcp add --transport http trackmcp https://trackmcp.com/api/mcp
```

Codex:

```bash
codex mcp add trackmcp --url https://trackmcp.com/api/mcp
codex mcp login trackmcp
```

Cursor and any other client that accepts a remote MCP server URL: point it at
`https://trackmcp.com/api/mcp` and sign in when it asks. Either way you approve
the connection in a browser, so there is no key to copy. Clients that cannot do
OAuth can use a workspace API key as a bearer token instead.

## The five tools

| Tool | The question it answers |
| --- | --- |
| `failing_tools` | What is failing right now, with the error counts the workspace already records. |
| `unused_tools` | What the server advertises that nobody calls. |
| `clients_calling` | Which clients and versions connect, and how many accounts are active. |
| `workflow_completion` | Whether work finishes: completion rate, funnel, recent workflows. |
| `what_changed` | Day-by-day activity for the window, plus the product's own insights. |

Every tool takes one optional argument, `days`, between 1 and 90, default 7.

## Authentication

The server is protected. A client connects, the person approves it in the
browser, and the client gets a token for that workspace. The token is an API key
for that workspace, so revoking it in account settings stops that client
immediately.

## Limits

Read-only. One workspace per token. Ninety days of history at most, and the same
retention rules as the dashboard.

## This repository

`trackmcp-nextjs/` is the web app and the MCP server, `packages/` holds shared
code, `supabase/` holds the schema and migrations, `infra/` the deployment
configuration. The operational documents in the repository root are internal
planning and release records.
