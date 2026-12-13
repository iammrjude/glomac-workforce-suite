// apps/website/next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
