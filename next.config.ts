import type { NextConfig } from "next";
import { ALLOW_INDEXING } from "./lib/site";

const nextConfig: NextConfig = {
  // The idle Next badge otherwise covers the Film tab on phones.
  devIndicators: false,
  // Next.js 16 defaults: Cache Components ("use cache") + Partial Prefetching.
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // TMDB already serves every image pre-resized from its own CDN
    // (w342 posters, w1280 backdrops ...). Re-optimising them on our server
    // would only cost CPU on a small Node host, so we pass them straight through.
    unoptimized: true,
  },
  // Dev server only: lets a phone or tablet on the same home network
  // (e.g. http://192.168.x.x:3000) load the dev scripts for testing.
  // Has no effect on `next build` / `next start`.
  allowedDevOrigins: ["192.168.*.*"],
  // Basic security headers on every response. No Content-Security-Policy:
  // the YouTube trailer and Next's inline scripts would need a careful allowlist.
  headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Never guess a file's type from its content.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Other sites only learn our domain, never the full page address.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // No other site may show WEXOTV inside a frame (clickjacking).
          { key: "X-Frame-Options", value: "DENY" },
          // The site never needs camera, microphone or location.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Demo: keep every response out of search engines, including the
          // search API. See ALLOW_INDEXING in lib/site.ts.
          ...(ALLOW_INDEXING ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
        ],
      },
    ];
  },
};

export default nextConfig;
