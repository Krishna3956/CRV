import type { ArtKey } from "./art";
import type { Enrichment } from "./enrichment";
import type { Block } from "./posts";

/* Editorial enrichment for the December 2026 batch: cover art, key takeaways,
   and inline inserts spliced into the body at the given index. */

const fig = (art: ArtKey, c: string, after: number) => ({
  after,
  block: { t: "figure", art, c } as Block,
});
const note = (title: string, c: string, after: number) => ({
  after,
  block: { t: "callout", title, c } as Block,
});

export const editorial2026Enrichment: Record<string, Enrichment> = {
  "mcp-server-works-in-one-client-not-another": {
    art: "client-split",
    takeaways: [
      "A failure in one client is usually the client's configuration, transport, authentication, protocol revision, or cache, not the server.",
      "The 2026-07-28 revision retired the initialize handshake, so clients on different revisions reach the same server differently.",
      "Server-side evidence ends the debate: no request, no credential, no tool selection, and a failed call are four different problems.",
    ],
    inserts: [
      fig("client-split", "One server, two clients: the catalog is identical, and the client layer decides whether its tools ever appear.", 4),
      note("Evidence before configuration guesses", "If the server logged no request from the failing client, the fix is above the transport. If it logged a tools/list and no tools/call, the catalog is the problem.", 27),
    ],
  },
  "mcp-server-rate-limits-what-to-return": {
    art: "rate-budget",
    takeaways: [
      "The specification requires rate limiting and defines no response contract, so the shape you choose becomes the contract your integrators code against.",
      "Key limits on the credential's identity, not on a connection or an IP, because the 2026-07-28 revision removed the session identifier.",
      "A refusal the model can read beats a bare 429, and a limited write must say whether the work happened.",
    ],
    inserts: [
      fig("rate-budget", "One identity, three tool classes, one shared minute: the budget only protects anything if each class has its own share.", 7),
      note("Read the refusal twice", "The transport sees a status code. The model sees text. A limit that only the transport can see will be retried until something breaks.", 26),
    ],
  },
  "mcp-tool-results-too-large": {
    art: "result-size",
    takeaways: [
      "The specification sets no size ceiling for a tool result, so the real limit is enforced by the host's context budget, the transport, or the model's attention.",
      "Silent truncation is the dangerous case: the model cannot tell an incomplete answer from a complete one, so the server has to say what was cut.",
      "A cursor, a resource link, or a follow-up tool is worth more than a bigger limit, because it keeps the payload addressable without spending context.",
    ],
    inserts: [
      fig("result-size", "A result that overflows the context box does not fail cleanly: it either gets cut by the host or crowds out the rest of the task.", 7),
      note("Say what was cut", "Total, returned, and what to call next. Three fields turn a silent truncation into a result the agent can act on.", 16),
    ],
  },
  "mcp-server-on-serverless": {
    art: "serverless",
    takeaways: [
      "The 2026-07-28 revision removed the handshake and the session id, so a function can answer any request without memory of the last one.",
      "Two things still do not fit: the long-lived subscriptions/listen stream, and work that outlives the request.",
      "State that used to live in the process has to become an explicit handle, a shared counter, or a job id the caller polls.",
    ],
    inserts: [
      fig("serverless", "Requests can land on any instance now; the listen stream and the long-running job are the two paths that cannot.", 9),
      note("Check the failure shape", "Cold starts and platform timeouts show up as latency and edge errors, not as tool errors, so a tool-error dashboard will look healthy while users wait.", 21),
    ],
  },
  "mcp-tool-call-cancellation": {
    art: "cancel-stream",
    takeaways: [
      "Cancellation is defined per transport: closing the response stream on Streamable HTTP, a notifications/cancelled notification on stdio.",
      "A server receiving cancellation should stop, free resources, and send no response, and it may ignore one that arrives after the work finished.",
      "The signal stops the client waiting, not the work: idempotent writes and a commit at the end are what protect a cancelled call from becoming a duplicate one.",
    ],
    inserts: [
      fig("cancel-stream", "The same cancellation looks like two different events: a notification carrying a request id on stdio, and a closed stream on Streamable HTTP.", 8),
      note("What a cancel does not do", "It does not roll anything back. If the write already committed, the caller has an answer they did not wait for and will probably retry, so deduplicate on an id the caller supplies.", 19),
    ],
  },
};
