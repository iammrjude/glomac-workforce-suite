import type { Metadata } from "next";
import { NotFoundView } from "@/components/not-found-view";
import { SiteFooter } from "@/components/site-footer";
import { SiteNav } from "@/components/site-nav";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <SiteNav />
      <main id="main" className="flex flex-1 flex-col"><NotFoundView /></main>
      <SiteFooter />
    </>
  );
}
