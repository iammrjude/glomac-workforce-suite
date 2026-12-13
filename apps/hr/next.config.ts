// apps/hr/next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
