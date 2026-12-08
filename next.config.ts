import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // The bank and card-network logo files are optional and not part of the open-source repository (public/banks/ is
  // left out of it). Whether they exist is decided at build time; without them the app shows runtime favicons and text.
  env: { NEXT_PUBLIC_BUNDLED_LOGOS: existsSync(join(process.cwd(), "public", "banks")) ? "1" : "0" },
  cacheComponents: true,
  // Lets a phone on the same Wi-Fi open the dev server by the Mac's local IP (dev only; ignored in production).
  allowedDevOrigins: ['192.168.*.*'],
  // Security headers from the Next.js PWA guide, plus no-cache on the service worker so updates arrive promptly.
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
