import type { Block, Post } from "./posts";

const p = (c: string): Block => ({ t: "p", c });
const h = (c: string): Block => ({ t: "h2", c });
const ul = (c: string[]): Block => ({ t: "ul", c });
const code = (c: string): Block => ({ t: "code", c });
const quote = (c: string): Block => ({ t: "quote", c });
const faq = (q: string, a: string): Block => ({ t: "faq", q, a });
const links = (items: { label: string; href: string }[]): Block => ({ t: "links", items });
const callout = (title: string, c: string): Block => ({ t: "callout", title, c });

/* December 2026 editorial batch. One post per file so a later post can be
   added without touching the generated batches above it. */
export const editorial2026: Post[] = [
  {
    slug: "mcp-server-works-in-one-client-not-another",
    title: "Why Your MCP Server Works in One Client and Not Another",
    tag: "MCP troubleshooting",
    excerpt:
      "The same MCP server can connect in one client and fail in another. Work through the six layers that actually differ: config file and key, transport, authentication, protocol revision, list caching, and host policy.",
    date: "Dec 24, 2026",
    read: "10 min read",
    updated: "Dec 24, 2026",
    verified: "Dec 24, 2026",
    keywords: [
      "MCP server works in one client but not another",
      "MCP client compatibility",
      "MCP server not showing up in client",
      "MCP tools not appearing",
      "MCP server troubleshooting",
    ],
    related: [
      "how-to-connect-an-mcp-server-to-an-ai-client",
      "mcp-transports-stdio-and-streamable-http",
      "mcp-protocol-version-negotiation-server-discover",
      "mcp-2026-07-28-migration-guide",
    ],
    body: [
      p("When an MCP server connects in one client and fails in another, the server is usually doing what it was built to do. What differs is the layer above it: where that client looks for configuration, which transport it speaks, how it authenticates, which protocol revision it negotiates, whether it trusts a cached tool list, and what its host policy allows. Find the first layer that differs and most of these failures resolve in minutes instead of an afternoon."),
      quote("A server that works in one client proves the server starts. It does not prove another client can find it, authenticate to it, or see its tools."),
      callout("The short version", "Check the client's own configuration and logs before you change server code. Work in this order: config file and key, transport, authentication, protocol revision, cached catalog, host policy."),
      h("Six layers, in the order they fail"),
      ul([
        "Configuration: each client reads a specific file and a specific key. A block written for another client is valid JSON that configures nothing.",
        "Transport: stdio, Streamable HTTP, SSE, or WebSocket. Not every client speaks all four, and a local process is not reachable from a hosted client at all.",
        "Authentication: OAuth discovery, issuer checks, token audience, and whether the client will send credentials to a non-HTTPS endpoint.",
        "Protocol revision: a client that speaks 2026-07-28 and one that still uses the initialize handshake reach the same server differently.",
        "Discovery cache: a client can show a tool list it saved hours ago, so a new tool looks missing and a removed tool still appears.",
        "Host policy: approvals, workspace trust, allowlists, and admin controls can hide a server that is configured and healthy.",
      ]),
      h("Layer 1: the config file and the key name moved"),
      p("Every client reads its own file, and the entry shapes are similar enough to copy by accident. A wrong key is silent: no error, no server, nothing in the interface. As of December 2026, the common destinations are:"),
      ul([
        "Claude Desktop: servers are installed and managed as desktop extensions under Settings > Extensions, with custom .mcpb builds added from Advanced settings. Connected servers and their tools appear under Connectors in the composer.",
        "Claude Code: use claude mcp add, or commit mcpServers in a project .mcp.json. Scope matters, because local, project, and user scope can define the same server name against different endpoints.",
        "Grok Build, the editor that shipped as Cursor: a project .cursor/mcp.json and a global ~/.cursor/mcp.json both use an mcpServers object. The terminal interface reads [mcp_servers] in config.toml and also reads .cursor/mcp.json for compatibility.",
        "VS Code with Copilot: the current harness reads a top-level mcpServers object in $COPILOT_HOME/mcp-config.json, or a workspace .mcp.json. The older .vscode/mcp.json belongs to the deprecated Local harness, which is scheduled for removal in February 2027.",
        "ChatGPT: there is no local config file. A custom MCP server is a remote endpoint added from Plugins, so a stdio server cannot connect at all.",
      ]),
      callout("The error worth knowing", "Claude Code reads a JSON entry that has a url but no type as a stdio server, skips it, and tells you to add \"type\": \"http\" (or \"sse\" or \"ws\"). A server copied from another client's README fails here more often than anywhere else."),
      h("Layer 2: transports are not equally supported"),
      p("A stdio server is a process the client launches, so it inherits that client's environment rather than your shell's. A remote server is a URL, so it needs an endpoint the client can actually reach. Hosted clients sit outside your network: ChatGPT requires a public HTTPS endpoint or a Secure MCP Tunnel, while Grok Build and Claude Code both support stdio, Streamable HTTP, and SSE. Claude Code treats SSE as deprecated and switches to it only when a server does not accept HTTP."),
      ul([
        "stdio: check that the command resolves on the client's PATH, the runtime version, the working directory, and every environment variable the server needs. A client launched from a desktop icon often has a shorter PATH than your terminal.",
        "Streamable HTTP: check the endpoint path, TLS, and the headers the client sends. Under the 2026-07-28 revision each request declares its protocol version, and requests carry Mcp-Method and Mcp-Name headers so gateways can route without parsing bodies. A proxy that strips unknown headers breaks a compliant client.",
        "SSE: legacy but still supported through a deprecation window. If one client connects over SSE and another only tries HTTP, the same URL behaves differently.",
        "Local-only clients: a stdio server can be exposed behind a local HTTP endpoint, but that is a deployment change, not a configuration change.",
      ]),
      h("Layer 3: authentication fails quietly"),
      p("Authentication is where MCP integrations take the longest, and where two clients diverge most. A server that accepts a static bearer token in one client may require OAuth in another, and the failure often surfaces as an empty tool list rather than an error message."),
      ul([
        "OAuth discovery: the client fetches protected resource metadata, then authorization server metadata. A wrong resource URL or a missing metadata document stops the flow before a token exists.",
        "Issuer validation: the 2026-07-28 revision requires authorization servers to return iss and clients to validate it. Claude Code fails a sign-in whose authorization response names an unexpected issuer.",
        "Token endpoints: Claude Code sends MCP OAuth credentials only to an HTTPS token endpoint, or to localhost, *.localhost, 127.0.0.1, and ::1. A server on a LAN address over plain HTTP cannot complete sign-in there.",
        "Registration: Dynamic Client Registration is deprecated in favor of Client ID Metadata Documents. Clients that still use DCR work with servers that accept it, which is one reason the same server authenticates in one client and not another.",
        "Audience: a token minted for one resource should not be reused for another. If your server validates audience, a client that requests a different audience fails even though the user is signed in.",
      ]),
      h("Layer 4: the first request changed shape"),
      p("The 2026-07-28 revision retired the initialize and initialized exchange along with the Mcp-Session-Id header. Requests are now self-describing: each one carries its protocol version and the client's identity and capabilities in _meta, and server/discover exists for clients that want capabilities up front. A client that asks whether a server supports the new revision and gets no answer falls back to the older handshake, and that fallback path is where mixed-revision support breaks."),
      code(`POST /mcp HTTP/1.1
Content-Type: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/list

{"jsonrpc":"2.0","id":1,"method":"tools/list",
 "_meta":{"io.modelcontextprotocol/clientInfo":{"name":"client-name","version":"1.0"}}}`),
      p("Two consequences matter when a single client fails. A server that implements only the pre-2026 handshake can still work with a new client through fallback, but it loses header-based routing and cache hints. An older client that expects initialize fails against a server that has dropped it without a fallback. If one client works and another does not, log the revision each request declares before changing anything else."),
      h("Layer 5: the client may be showing a cached catalog"),
      p("List responses now carry ttlMs and cacheScope, and clients are free to cache tool catalogs between sessions. Claude Code shows this directly: a remote server you used before can appear as cached 2h ago, connects on first use, with the tool count it saw then, loaded from a previous session's discovery cache."),
      ul([
        "A tool you added after the cache was written does not appear until the entry is discarded or expires.",
        "A tool you removed still appears, and calls to it fail at the server.",
        "The cache is per server and per client, so one client shows the new catalog while another shows the old one.",
        "In Claude Code, reconnecting, clearing authentication, or removing and re-adding the server discards the entry. Other clients have their own equivalent.",
      ]),
      h("Layer 6: host policy decides what the model can see"),
      p("The last layer is the client's own governance, and it is invisible from the server. Claude Code refuses a project .mcp.json server until you trust the workspace and approve it, reports Blocked by enterprise managed policy for a server an administrator denied, and hides servers rejected by an allowlist or denylist. VS Code inherits Workspace Trust, so a server in a workspace configuration does not start in Restricted Mode. ChatGPT requires an admin or owner to create and publish a custom server for a Business or Enterprise workspace."),
      ul([
        "Approvals: a project-scoped server stays at Pending approval until someone runs the client in that folder and accepts it.",
        "Disabled lists: disabledMcpServers, disabledMcpjsonServers, and enabledMcpServers are separate switches, and only one applies to a given server.",
        "Reserved names: Claude Code reserves names such as workspace and computer-use, and skips a configuration that uses one.",
        "Tool loading: some clients load tools on demand through tool search, so a slow or failed discovery looks like a missing tool until the next request.",
      ]),
      h("Read the failure from the server side"),
      p("Before changing configuration, check whether the failing client reached your server at all. That single fact separates a client problem from a server problem, and it is the step most debugging sessions skip."),
      ul([
        "No request arrived: the problem is configuration, transport, or the client's network path. No server change will fix it.",
        "A request arrived without a credential: the client never completed the OAuth flow, or it sent no credential where one is required.",
        "tools/list arrived but no tools/call followed: the model did not select a tool. That is a catalog, description, or client policy problem, not a transport problem.",
        "tools/call arrived and failed: now the server owns the failure, and the result state tells you whether the transport succeeded while the tool failed.",
        "The client name and version in _meta tell you which client is actually calling, which is often not the one you assumed.",
      ]),
      p("This is the question TrackMCP exists to answer: which clients connect, which tools they discover, and where the first failure lands. Server-side evidence will not explain a client's internal policy, but it ends the argument about which side is broken."),
      h("A five-minute order of operations"),
      ul([
        "Read the client's own status. Claude Code has claude mcp list and claude mcp get; Claude Desktop writes mcp.log and mcp-server-NAME.log; Grok Build and VS Code show server state in their own panels.",
        "Confirm the file and the key. Open the file the client actually reads, not the one in the README you copied.",
        "Run the server yourself in the shape the client uses: the same command for stdio, or one request with the same headers for HTTP.",
        "Compare a working client and a failing client against the same server: protocol revision, transport, credential, and catalog size.",
        "Clear the discovery cache if the catalog is the only difference, then check again.",
        "Check policy last, because it is the only layer that hides a healthy server without an error.",
      ]),
      h("Frequently asked questions"),
      faq("Why does my MCP server show tools in Claude Code but not in VS Code?", "They read different files. Claude Code reads a project .mcp.json or the entry you added with claude mcp add. The current VS Code Copilot harness reads a top-level mcpServers object in $COPILOT_HOME/mcp-config.json or a workspace .mcp.json. A configuration in .vscode/mcp.json belongs to the deprecated Local harness and may not be read at all."),
      faq("Do I need a separate build for each client?", "Usually not. One server can serve stdio and Streamable HTTP, and can answer both the 2026-07-28 revision and the older handshake. Separate builds become necessary only when a client requires a transport or an authorization flow you cannot support in one process."),
      faq("Why does the tool list change after a restart?", "Because the client cached it. List responses carry ttlMs and cacheScope, and several clients keep a discovery cache between sessions. Restarting, reconnecting, or re-adding the server discards the entry and forces a fresh tools/list."),
      faq("Can ChatGPT connect to a local MCP server?", "Not directly. ChatGPT adds custom MCP servers as remote endpoints: a public HTTPS MCP URL, or a Secure MCP Tunnel. A stdio server has to be exposed before ChatGPT can reach it."),
      faq("Is a 200 response proof that the client connected?", "No. A 200 proves a request reached something. It does not prove protocol negotiation, authentication, or that the client received a usable catalog. Check the JSON-RPC result, and check the server's own record of the call."),
      links([
        { label: "MCP 2026-07-28 specification announcement", href: "https://blog.modelcontextprotocol.io/posts/2026-07-28/" },
        { label: "Claude Code MCP reference", href: "https://docs.claude.com/en/docs/claude-code/mcp" },
        { label: "Claude Desktop local MCP servers", href: "https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop" },
        { label: "Grok Build MCP documentation", href: "https://cursor.com/docs/mcp" },
        { label: "VS Code MCP configuration reference", href: "https://code.visualstudio.com/docs/agents/reference/mcp-configuration" },
        { label: "Connecting custom MCP servers in ChatGPT", href: "https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt" },
        { label: "How to connect an MCP server to an AI client", href: "/blog/how-to-connect-an-mcp-server-to-an-ai-client" },
        { label: "MCP transports: stdio and Streamable HTTP", href: "/blog/mcp-transports-stdio-and-streamable-http" },
      ]),
    ],
  },
];
