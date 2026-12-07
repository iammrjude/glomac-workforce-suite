import type { MetadataRoute } from "next";

const BASE = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002";
const PAGES = ["", "/features", "/solutions", "/pricing", "/security", "/about", "/contact", "/help", "/sign-up", "/verify", "/terms", "/privacy", "/dpa"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${BASE}${p}`, changeFrequency: "monthly", priority: p === "" ? 1 : 0.6 }));
}
