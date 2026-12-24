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
};
