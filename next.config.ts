import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Every page is dynamic (the layout reads the login cookie), so by default the client router keeps nothing and
    // each tap waits on the server. A screen visited in the last 30 s, or prefetched in the last 5 min, opens at once.
    // Server data that changes on the device's behalf is refreshed explicitly (SyncManager calls router.refresh()).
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
