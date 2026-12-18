// apps/website/next.config.ts
import type { NextConfig } from "next";

/**
 * Security headers on every page: no showing our pages inside other sites (clickjacking), no guessing file types,
 * share only the site name when a link is clicked, always use HTTPS, and no camera, microphone or location.
 */
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://checkout.paystack.com; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  /* config options here */
  // The marketing pages are the same for everyone, so Cache Components (create-next-app's default) stays on.
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: ["@workforce/ui", "@workforce/db", "@workforce/email"],
  serverExternalPackages: ["mongoose", "nodemailer"],
  // Job applications can carry a CV and a placement letter of up to 5 MB each.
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
