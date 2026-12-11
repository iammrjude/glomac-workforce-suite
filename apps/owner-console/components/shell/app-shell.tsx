import Link from "next/link";
import type { ReactNode } from "react";
import { Bell, LogOut, Search } from "lucide-react";
import { Invoice, PlatformEvent, platformSettings, SupportTicket } from "@workforce/db";
import { initials } from "@workforce/ui";
import { navFor } from "@/lib/nav";
import { homeFor, type Ctx } from "@/lib/session";
import { DAY, isOverdue, nowMs } from "@/lib/data";
import { MobileMenu, SideNav, type Counts } from "./nav-client";

async function countsFor(ctx: Ctx): Promise<Counts & { news: number }> {
  const now = nowMs();
  const [unpaid, support, news] = await Promise.all([
    ctx.can("invoices") ? Invoice.find({ status: { $ne: "paid" }, void: { $ne: true } }).select("status dueAt failedAt void").lean() : Promise.resolve([]),
    ctx.can("support") ? SupportTicket.countDocuments({ status: { $in: ["open", "waiting"] } }) : Promise.resolve(0),
    PlatformEvent.countDocuments({ createdAt: { $gte: new Date(now - DAY) } }),
  ]);
  return { invoices: unpaid.filter((i) => isOverdue(i, now) || i.failedAt).length, support, news };
}

/** The signed-in frame: sidebar, top bar and (on phones) the menu. */
export async function AppShell({ ctx, children }: { ctx: Ctx; children: ReactNode }) {
  const groups = navFor(ctx.can);
  const [counts, settings] = await Promise.all([countsFor(ctx), platformSettings()]);
  const name = ctx.user.name;
  const title = ctx.role === "owner" ? "Owner console" : ctx.role === "sales" ? "Sales · owner console" : "Support · owner console";
  const home = homeFor(ctx.role);
  return (
    <div className="min-h-full bg-surface md:flex">
      <div className="no-print hidden w-19 shrink-0 bg-navy md:block xl:w-60">
      <aside className="sticky top-0 flex h-screen flex-col gap-3.5 overflow-y-auto px-3 py-4.5 text-[#c9d2e3] xl:px-3.5">
        <Link href={home} className="flex items-center justify-center gap-2.75 py-1 no-underline xl:justify-start xl:px-2">
          <span className="grid size-9.5 shrink-0 place-items-center rounded-[10px] bg-gold font-display text-[15px] font-extrabold text-navy">WS</span>
          <span className="hidden min-w-0 xl:block">
            <span className="block truncate font-display text-[15px] font-bold text-white">Workforce Suite</span>
            <span className="block text-xs text-[#8a96ad]">Glomac owner console</span>
          </span>
        </Link>
        <SideNav groups={groups} counts={counts} />
        <div className="mt-auto flex flex-col gap-2 border-t border-white/10 pt-3">
          <form action="/sign-out" method="post">
            <button type="submit" title="Sign out" className="flex w-full items-center justify-center gap-3 rounded-[9px] px-3 py-1.75 text-sm font-medium text-[#c9d2e3] hover:bg-white/5 hover:text-white xl:justify-start">
              <LogOut size={18} strokeWidth={1.8} className="text-[#8a96ad]" aria-hidden /><span className="sr-only xl:not-sr-only">Sign out</span>
            </button>
          </form>
          <p className="hidden px-3 text-xs leading-relaxed text-[#8a96ad] xl:block">
            {settings.business?.product || "Workforce Suite"} · {settings.statusPage ? <a href={/^https?:\/\//.test(settings.statusPage) ? settings.statusPage : `https://${settings.statusPage}`} target="_blank" rel="noopener noreferrer" className="text-[#8a96ad] underline-offset-2 hover:text-white">status page</a> : "owner console"}
          </p>
        </div>
      </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex min-h-15 items-center gap-3 border-b border-line bg-white px-4 py-2.5 md:min-h-16 md:gap-4 md:px-6 md:py-3 xl:px-8">
          <div className="md:hidden">
            <MobileMenu groups={groups} counts={counts} person={{ name, title, initials: initials(name) }} />
          </div>
          <Link href={home} className="flex min-w-0 items-center gap-2.5 no-underline md:hidden">
            <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-gold font-display text-[13px] font-extrabold text-navy">WS</span>
            <b className="truncate font-display text-[15px] text-navy">Workforce Suite</b>
          </Link>
          <form action="/search" className="hidden h-10 max-w-105 flex-1 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-muted md:flex" role="search">
            <Search size={16} aria-hidden />
            <label htmlFor="global-search" className="sr-only">Search</label>
            <input id="global-search" name="q" placeholder="Search companies, invoices, licences" className="w-full border-0 bg-transparent text-sm text-ink outline-none" />
          </form>
          <div className="ml-auto flex items-center gap-2 md:gap-3">
            <Link href="/search" aria-label="Search" className="grid size-10 place-items-center rounded-[10px] border border-line bg-white text-[#3a4456] md:hidden"><Search size={18} strokeWidth={1.8} aria-hidden /></Link>
            <Link href="/activity" aria-label={counts.news ? `Activity, ${counts.news} new today` : "Activity"} className="relative grid size-10 place-items-center rounded-[10px] border border-line bg-white text-[#3a4456]">
              <Bell size={18} strokeWidth={1.8} aria-hidden />
              {counts.news ? <span className="absolute right-2.25 top-2 size-2 rounded-full border-2 border-white bg-coral" aria-hidden /> : null}
            </Link>
            <span className="hidden items-center gap-2.5 md:flex">
              <span className="grid size-9 place-items-center rounded-full bg-[#efe9f6] text-[12.5px] font-bold text-[#5b3f86]" aria-hidden>{initials(name)}</span>
              <span className="hidden xl:block">
                <b className="block text-sm text-navy">{name}</b>
                <span className="block text-xs text-muted">{title}</span>
              </span>
            </span>
          </div>
        </header>
        <main id="main" className="flex flex-col gap-5.5 px-4 pb-12 pt-5 md:px-6 md:pt-7 xl:px-8">{children}</main>
      </div>
    </div>
  );
}
