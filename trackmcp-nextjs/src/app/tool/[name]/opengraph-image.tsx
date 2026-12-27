import { ImageResponse } from "next/og";
import { getToolByName } from "@/lib/repository/queries";
import { ogImageResponse, readOgImage, writeOgImage } from "@/lib/og/store";
import { OgRenderQueueFullError, withOgRenderSlot } from "@/lib/og/render-gate";
import { formatCount } from "../../../lib/format/number";

export const alt = "MCP server on TrackMCP";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/* `revalidate` alone does not keep this render: the standalone server has no
   persistent incremental cache, so Next's copy dies with the instance and every
   restart renders cold. The bytes are kept in object storage instead (see
   lib/og/store.ts), keyed by slug, so a slug is rendered once and then read. */
export const revalidate = 21600;
export const dynamic = "force-static";

export default async function ToolOgImage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const cacheKey = `tool/${name}.png`;
  const stored = await readOgImage(cacheKey);
  if (stored) return ogImageResponse(stored.bytes, stored.contentType);
  const tool = await getToolByName(name);
  const repo = tool?.repo_name || decodeURIComponent(name);
  const desc = (tool?.description || "A Model Context Protocol server in the TrackMCP directory.").slice(0, 140);
  const stars = tool?.stars || 0;

  /* One render at a time per slot: a cold cache plus a crawler is what drove the
     heap to the ceiling, so the burst is bounded here rather than trusted. */
  const bytes = await withOgRenderSlot(async () => {
    const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#ffffff",
          padding: "72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: "#16a34a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <g stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round">
                <path d="M16 16 Q20.5 10 25 7" />
                <path d="M16 16 Q10 20.5 7 25" />
                <path d="M16 16 Q22.5 20 25 25" />
              </g>
              <g fill="#ffffff">
                <circle cx="6.6" cy="6.6" r="4.4" />
                <circle cx="7" cy="25" r="4" />
                <circle cx="25" cy="25" r="4" />
                <circle cx="25" cy="7" r="4" />
                <circle cx="16" cy="16" r="4.4" />
              </g>
            </svg>
          </div>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em" }}>
            <span style={{ color: "#171717" }}>track</span>
            <span style={{ color: "#16a34a" }}>mcp</span>
          </div>
          <div style={{ fontSize: 22, color: "#a3a3a3", marginLeft: 8 }}>· MCP Repository</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 72, fontWeight: 700, color: "#0a0a0a", letterSpacing: "-0.03em", lineHeight: 1.02, maxWidth: 1000 }}>
            {repo}
          </div>
          <div style={{ fontSize: 30, color: "#525252", maxWidth: 960, lineHeight: 1.3 }}>{desc}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 26, color: "#404040" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="#f59e0b">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
            {formatCount(stars)} stars
          </div>
          {tool?.language ? <div>{tool.language}</div> : null}
        </div>
      </div>
    ),
    { ...size }
    );
    /* ImageResponse renders lazily: the PNG is produced when the body is read,
       not when the object is constructed. The slot has to cover the read, or it
       bounds nothing but a wrapper. */
    return image.arrayBuffer();
  }).catch((error: unknown) => {
    if (error instanceof OgRenderQueueFullError) return null;
    throw error;
  });
  if (!bytes) {
    /* Fail fast rather than park the connection: a crawler retries a 503, and a
       visitor who lands on a queued slug gets the browser's own retry instead
       of a request held open for half a minute. */
    return new Response(null, {
      status: 503,
      headers: { "retry-after": "2", "cache-control": "no-store" },
    });
  }
  /* Only a real tool's image is kept. A slug that is not listed yet would
     otherwise store the fallback picture under a key that is never re-rendered
     once the listing exists. */
  if (tool) await writeOgImage(cacheKey, bytes, contentType);
  return ogImageResponse(bytes, contentType);
}
