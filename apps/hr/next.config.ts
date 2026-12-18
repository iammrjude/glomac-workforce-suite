// apps/hr/next.config.ts
import type { NextConfig } from "next";

/**
 * Security headers on every page: no showing our pages inside other sites (clickjacking), no guessing file types,
 * share only the site name when a link is clicked, always use HTTPS, and camera (kiosk photo check) and location (phone clock-in) on our own pages only.
 */
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://checkout.paystack.com; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self), payment=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  /* config options here */
  // Kept from create-next-app. Every HR page is personal, so pages read their data inside <Suspense>.
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: ["@workforce/ui", "@workforce/db", "@workforce/email"],
  serverExternalPackages: ["mongoose", "nodemailer"],
  // Excel imports, CVs and documents can be up to 10 MB.
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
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
