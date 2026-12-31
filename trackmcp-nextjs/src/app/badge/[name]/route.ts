import { getClaimState } from "@/lib/repository/claims";
import { toolSlug } from "@/lib/repository/types";

/* A small SVG an owner can paste into a README.

   It exists to be embedded, so it is cheap, cacheable, and never touches the
   GitHub API. The link back to the listing is the point: it is the only
   backlink mechanism in this ecosystem that scales without asking anyone for
   a favour. */

export const revalidate = 300;

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function badge(label: string, value: string, valueColor: string): string {
  const labelWidth = Math.max(46, label.length * 6.6 + 12);
  const valueWidth = Math.max(52, value.length * 6.6 + 12);
  const total = labelWidth + valueWidth;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total.toFixed(0)}" height="20" role="img" aria-label="${escapeXml(label)}: ${escapeXml(value)}">
  <title>${escapeXml(label)}: ${escapeXml(value)}</title>
  <linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>
  <clipPath id="r"><rect width="${total.toFixed(0)}" height="20" rx="3" fill="#fff"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth.toFixed(0)}" height="20" fill="#1a1a1a"/>
    <rect x="${labelWidth.toFixed(0)}" width="${valueWidth.toFixed(0)}" height="20" fill="${valueColor}"/>
    <rect width="${total.toFixed(0)}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
    <text x="${(labelWidth / 2).toFixed(0)}" y="14">${escapeXml(label)}</text>
    <text x="${(labelWidth + valueWidth / 2).toFixed(0)}" y="14">${escapeXml(value)}</text>
  </g>
</svg>`;
}

export async function GET(_request: Request, context: { params: Promise<{ name?: string }> }) {
  const params = await context.params;
  const raw = (params.name ?? "").replace(/\.svg$/i, "");
  if (!raw) return new Response("Not found", { status: 404 });

  let slug = raw;
  try {
    slug = decodeURIComponent(raw);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const state = await getClaimState(slug, null);
  if (!state) return new Response("Not found", { status: 404 });

  const canonical = toolSlug(state.githubUrl, state.repoName);
  const body = state.claimed ? badge("TrackMCP", "claimed", "#2f6f4f") : badge("TrackMCP", "listed", "#4a4a4a");
  return new Response(body, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=600",
      "X-TrackMCP-Slug": canonical,
    },
  });
}
