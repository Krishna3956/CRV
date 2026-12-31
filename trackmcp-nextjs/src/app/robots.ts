import type { MetadataRoute } from "next";

/**
 * The generated Open Graph images are the most expensive thing the origin does:
 * satori and resvg render a 1200x630 PNG per tool in about a second of CPU and
 * tens of megabytes of native memory, outside the V8 heap. A crawler walking the
 * directory asked for one per tool page, that saturated the single vCPU, the
 * health check started missing its 5s timeout, and App Runner replaced the
 * instance every couple of minutes - which also threw away the in-process cache
 * so the next request rendered cold again.
 *
 * They are not content: nothing links to them, and they exist for link previews
 * on pages that are already indexed. Keeping crawlers off them costs nothing and
 * stops the loop.
 */
const OG_IMAGE_PATHS = ["/tool/*/opengraph-image", "/opengraph-image"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // /api/ stays closed to crawlers, but the MCP endpoint is meant to be
      // discovered and verified by registries and directories. A longer Allow
      // match wins over the shorter Disallow.
      { userAgent: "*", allow: ["/", "/api/mcp"], disallow: ["/admin", "/api/", ...OG_IMAGE_PATHS] },
      { userAgent: "GPTBot", allow: "/", disallow: OG_IMAGE_PATHS },
      { userAgent: "OAI-SearchBot", allow: "/", disallow: OG_IMAGE_PATHS },
      { userAgent: "ChatGPT-User", allow: "/", disallow: OG_IMAGE_PATHS },
      { userAgent: "ClaudeBot", allow: "/", disallow: OG_IMAGE_PATHS },
      { userAgent: "Claude-SearchBot", allow: "/", disallow: OG_IMAGE_PATHS },
      { userAgent: "Googlebot", allow: "/", disallow: OG_IMAGE_PATHS },
      { userAgent: "Google-Extended", allow: "/", disallow: OG_IMAGE_PATHS },
      { userAgent: "PerplexityBot", allow: "/", disallow: OG_IMAGE_PATHS },
      { userAgent: "Amazonbot", allow: "/", disallow: OG_IMAGE_PATHS },
      { userAgent: "Applebot-Extended", allow: "/", disallow: OG_IMAGE_PATHS },
      { userAgent: "CCBot", allow: "/", disallow: OG_IMAGE_PATHS },
    ],
    sitemap: [
      "https://trackmcp.com/sitemap-index.xml",
      "https://trackmcp.com/sitemap.xml",
      "https://trackmcp.com/tool-sitemap.xml",
    ],
    host: "https://trackmcp.com",
  };
}
