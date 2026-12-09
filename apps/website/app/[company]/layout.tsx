import Link from "next/link";
import { Suspense } from "react";
import { NotFoundView } from "@/components/not-found-view";
import { SiteFooter } from "@/components/site-footer";
import { SiteNav } from "@/components/site-nav";
import { Wrap } from "@/components/ui";
import { getCompany, shortName } from "@/lib/company";

// Every page here reads live company data from MongoDB, so it is allowed to wait for it.
export const instant = false;

/**
 * Any one-word address that isn't a website page lands here, because it could be a company (e.g. /acme).
 * If no company has that address, show the website's own 404 page at the same address.
 */
async function CompanyShell({ params, children }: { params: LayoutProps<"/[company]">["params"]; children: React.ReactNode }) {
  const { company: slug } = await params;
  const c = await getCompany(slug);
  if (!c) {
    return (
      <>
        <title>Page not found · Workforce Suite</title>
        <meta name="robots" content="noindex" />
        <SiteNav />
        <main id="main" className="flex flex-1 flex-col"><NotFoundView /></main>
        <SiteFooter />
      </>
    );
  }
  const link = "inline-flex items-center rounded-lg px-3 py-2 text-[15px] font-medium text-[#3a4456] hover:bg-surface hover:text-navy";
  return (
    <div className="flex min-h-full flex-1 flex-col bg-surface">
      <header className="border-b border-line bg-white">
        <Wrap className="flex min-h-18 flex-wrap items-center gap-x-3 gap-y-1 py-3">
          <Link href={`/${c.slug}/careers`} className="mr-auto flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-[10px] font-display text-sm font-extrabold" style={{ background: c.colors?.highlight ?? "#E9B949", color: c.colors?.primary ?? "#14213D" }}>{c.initials}</span>
            <b className="truncate font-display text-lg font-extrabold text-navy">{c.name}</b>
          </Link>
          <nav aria-label={`${c.name} careers`} className="flex items-center gap-1">
            <Link href={`/${c.slug}/careers`} className={link}>Open roles</Link>
            <Link href={`/${c.slug}/careers#about`} className={link}>About {shortName(c.name)}</Link>
          </nav>
        </Wrap>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="mt-auto border-t border-line bg-white py-6 text-[13px] text-muted">
        <Wrap className="flex flex-col justify-between gap-2 sm:flex-row">
          <span>© 2026 {c.name}{c.email ? ` · ${c.email}` : ""}</span>
          <span>Powered by <Link href="/" className="font-semibold text-teal">Workforce Suite</Link></span>
        </Wrap>
      </footer>
    </div>
  );
}

export default function CompanyLayout({ children, params }: LayoutProps<"/[company]">) {
  return (
    <Suspense fallback={<div className="flex-1 bg-surface" role="status" aria-label="Loading" />}>
      <CompanyShell params={params}>{children}</CompanyShell>
    </Suspense>
  );
}
