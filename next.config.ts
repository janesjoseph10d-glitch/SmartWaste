import type { NextConfig } from "next";
import { maxUploadMb } from "./src/lib/config";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Used on this origin only: geolocation by the report form and the worker's Directions button, camera by the report form.
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(self), microphone=()" },
];

// The proxy buffers each upload and cuts it off at 10 MB by default, less than one report may hold.
const MAX_PHOTOS = 3;
const uploadMb = maxUploadMb() * MAX_PHOTOS + 1;

const nextConfig: NextConfig = {
  experimental: { proxyClientMaxBodySize: `${uploadMb}mb` },
  // Every portal page depends on the signed-in user, so pages render dynamically
  // (Cache Components is not enabled).
  serverExternalPackages: ["@prisma/client", "sharp"],
  // The PDF export reads its Malayalam font from disk, which the build cannot see by itself.
  outputFileTracingIncludes: { "/api/v1/exports/ward-report": ["./src/assets/fonts/*.ttf"] },
  // Lets phones/laptops on the same Wi-Fi open the dev server via this PC's address.
  // *.lhr.life / *.localhost.run: public https tunnel (ssh -R 80:localhost:3000 nokey@localhost.run).
  allowedDevOrigins: ["172.31.72.110", "192.168.*.*", "*.trycloudflare.com", "*.ngrok-free.dev", "*.ngrok-free.app", "*.ngrok.app", "*.local", "*.lhr.life", "*.app.lhr.life", "*.localhost.run", "*.run.pinggy-free.link", "*.free.pinggy.net", "*.pinggy.link"],
  // Hide the dev-only "N" badge: on phones it sits on top of the bottom tab bar.
  devIndicators: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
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
