import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Each page is prerendered as a static shell (everything that is the same for everyone) and only the parts that
  // depend on the viewer stream in, inside <Suspense>. Links prefetch that shell, so a tap shows the page at once.
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // How long the browser keeps a page's parts that are not cached by a `"use cache"` lifetime of their own: 30 s for
    // request-time content, 5 min for prefetched shells. Server data that changes on the device's behalf is refreshed
    // explicitly (SyncManager calls router.refresh() after an upload).
    staleTimes: { dynamic: 30, static: 300 },
  },
  async redirects() {
    // MindSprint and Number Recall used to live at the top level; keep bookmarks and installed shortcuts working.
    return [
      { source: "/mindsprint", destination: "/games/mindsprint", permanent: true },
      { source: "/recall", destination: "/games/recall", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // The service worker must always be re-fetched so a new deploy can replace the old one.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
