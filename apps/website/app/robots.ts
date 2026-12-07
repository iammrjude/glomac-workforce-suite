import type { MetadataRoute } from "next";

const BASE = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/sign-up/done", "/contact/thanks"] }, sitemap: `${BASE}/sitemap.xml` };
}
