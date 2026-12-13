// apps/owner-console/next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Kept from create-next-app. Console pages read live data inside <Suspense>.
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: ["@workforce/ui", "@workforce/db", "@workforce/email"],
  serverExternalPackages: ["mongoose", "nodemailer"],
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
