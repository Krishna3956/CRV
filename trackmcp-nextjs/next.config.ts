import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Local QA can isolate a production build from a concurrently running
  // dev server with NEXT_DIST_DIR=.next-release. Production keeps .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  output: "standalone",
  reactCompiler: true,
  // This repository contains the web app in a subdirectory. Pin Turbopack to
  // that application root so an unrelated ancestor lockfile cannot expand the
  // filesystem boundary or change module-resolution behavior during a build.
  turbopack: {
    root: path.resolve(__dirname),
  },
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Cloudflare proxies the public hosts to the App Runner service, so the
  // request Next.js receives carries `x-forwarded-host` for the
  // *.awsapprunner.com origin while the browser sends the public host in
  // `Origin`. Next's Server Action CSRF check compares those two and aborts
  // every action with a 500 when they differ, which silently broke the
  // directory search and category filter (both are server actions). These are
  // the hosts this site is served on, not extra origins.
  experimental: {
    serverActions: {
      allowedOrigins: ["trackmcp.com", "www.trackmcp.com", "app.trackmcp.com"],
    },
  },
  async redirects() {
    return [
      // Legacy MCP-directory URLs → new repository home
      { source: "/tools", destination: "/repository", permanent: true },
      { source: "/mcp", destination: "/repository", permanent: true },
      { source: "/directory", destination: "/repository", permanent: true },
      { source: "/tools/test-mcp-server", destination: "/tools/mcp-server-tester", permanent: true },
      // The two docs URLs developers guess first. Neither page exists, so send
      // them somewhere real instead of a 404. Temporary on purpose: a real
      // quickstart page may be worth writing later.
      { source: "/docs/node", destination: "/docs/typescript", permanent: false },
      { source: "/docs/quickstart", destination: "/docs", permanent: false },
    ];
  },
  async rewrites() {
    return [
      // Keep the public XML sitemap URL while routing the dynamic segment
      // through a Next-supported path parameter.
      { source: "/tool-sitemap/:shard.xml", destination: "/tool-sitemap/:shard" },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Google Identity Services popup UX needs a popup-safe opener policy
          // so the chooser can return the credential to this window.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      {
        // Docs pages are prerendered, so Next marks them cacheable at the edge
        // for a year (s-maxage=31536000). A release then left the published
        // Python page serving the previous SDK import until someone purged it,
        // and a plain fetch from another POP kept returning the old HTML even
        // after a deploy. Keep the edge copy short so a release is visible on
        // its own, without anyone remembering to purge.
        source: "/docs/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
          },
        ],
      },
      {
        // Same reason as /docs: these marketing and content pages are
        // prerendered, so Next marks them cacheable at the edge for a year.
        // /blog and /pricing were still serving a year-long TTL after the docs
        // fix, which is how a release can sit invisible on the live site.
        // Authenticated surfaces are deliberately absent from this list: they
        // are dynamic and already send their own private caching headers.
        source: "/(blog|pricing|features|about|contact|security|support|terms|privacy|demo|top-mcp|mcp-servers|mcp-observability|mcp-server-analytics|mcp-tool-analytics|free-mcp-servers|track-mcp|submit-mcp)(/.*)?",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
          },
        ],
      },
      {
        // This header also applies to the 404 for a slug that does not exist
        // yet, so it has to stay short: a six-hour cache header on "not found"
        // is how a brand new listing stayed dead downstream of a single miss.
        source: "/tool/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=300, stale-while-revalidate=60",
          },
        ],
      },
      {
        // The Open Graph images are different: they are rendered once and then
        // served from object storage (src/lib/og/store.ts), so an edge copy is
        // never a stale page, only a stale picture. A day rather than a year
        // because this rule cannot tell a real tool from the fallback image a
        // missing slug gets, and a brand new listing must not wear a generic
        // preview for a year. Must stay after the /tool rule above: the later
        // matching header wins.
        source: "/tool/:path*/opengraph-image",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=600, s-maxage=86400, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/opengraph-image",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=600, s-maxage=86400, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
