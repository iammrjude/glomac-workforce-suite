"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, Lock, Menu, X } from "lucide-react";
import type { NavGroup } from "@/lib/nav";
import { NavIcon } from "./icons";

export type Counts = { invoices: number; support: number };

function activeHref(path: string, hrefs: string[]): string | null {
  let best: string | null = null;
  for (const h of hrefs) if ((path === h || path.startsWith(h + "/")) && (!best || h.length > best.length)) best = h;
  return best;
}

/** Sidebar links: full on laptops and desktops, icons only on tablets. */
export function SideNav({ groups, counts }: { groups: NavGroup[]; counts: Counts }) {
  const path = usePathname();
  const active = activeHref(path, groups.flatMap((g) => g.items.map((i) => i.href)));
  return (
    <div className="flex flex-col gap-3.5">
      {groups.map((g) => (
        <nav key={g.label} aria-label={g.label} className="flex flex-col">
          <div className="hidden px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[.08em] text-[#8a96ad] xl:block">{g.label}</div>
          <div className="mx-auto h-px w-8 bg-white/10 xl:hidden" aria-hidden />
          <div className="flex flex-col gap-0.5 pt-1 xl:pt-0">
            {g.items.map((i) => {
              const on = i.href === active;
              const n = i.count ? counts[i.count] : 0;
              return (
                <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} title={i.label}
                  className={`group relative flex items-center justify-center gap-3 rounded-[9px] px-3 py-1.75 text-sm font-medium no-underline xl:justify-start ${on ? "bg-white/9 text-white" : "text-[#c9d2e3] hover:bg-white/5 hover:text-white"}`}>
                  <NavIcon name={i.icon} className={on ? "text-gold" : "text-[#8a96ad] group-hover:text-[#c9d2e3]"} />
                  <span className="sr-only xl:not-sr-only">{i.label}</span>
                  {n ? <span className="absolute right-1 top-0.5 rounded-full bg-gold px-1.5 text-[10px] font-bold leading-4 text-navy xl:static xl:ml-auto xl:px-1.75 xl:py-px xl:text-[11px]">{n}<span className="sr-only"> need attention</span></span> : null}
                </Link>
              );
            })}
          </div>
        </nav>
      ))}
    </div>
  );
}

/** Phone: the ☰ button and the full-screen menu (design PMenu). */
export function MobileMenu({ groups, counts, person }: { groups: NavGroup[]; counts: Counts; person: { name: string; title: string; initials: string } }) {
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const active = activeHref(path, groups.flatMap((g) => g.items.map((i) => i.href)));
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);
  return (
    <>
      <button type="button" className="grid size-10 place-items-center rounded-[10px] border border-line bg-surface text-[#3a4456]" aria-label="Open menu" aria-expanded={open} onClick={() => setOpenOn(path)}>
        <Menu size={20} aria-hidden />
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-surface" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="bg-navy px-4 pb-4 pt-3 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-[10px] bg-gold font-display text-sm font-extrabold text-navy">WS</span>
              <b className="min-w-0 flex-1 truncate font-display text-base">Workforce Suite</b>
              <button type="button" onClick={() => setOpenOn(null)} aria-label="Close menu" className="grid size-10 place-items-center rounded-[10px] bg-white/10 text-white"><X size={20} aria-hidden /></button>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-[#efe9f6] text-sm font-bold text-[#5b3f86]">{person.initials}</span>
              <div className="min-w-0"><b className="block truncate text-[15px]">{person.name}</b><span className="block truncate text-[13px] text-[#c9d2e3]">{person.title}</span></div>
            </div>
          </div>
          <div className="flex flex-col gap-3 p-3.5 pb-10">
            {groups.map((g) => (
              <nav key={g.label} aria-label={g.label} className="overflow-hidden rounded-[14px] border border-line bg-white">
                <div className="border-b border-[#eef0f3] px-3.5 pb-1.5 pt-3 text-[11px] font-bold uppercase tracking-[.08em] text-muted">{g.label}</div>
                {g.items.map((i) => {
                  const n = i.count ? counts[i.count] : 0;
                  return (
                    <Link key={i.href} href={i.href} aria-current={i.href === active ? "page" : undefined} className={`flex items-center gap-3 border-b border-[#eef0f3] px-3.5 py-3 text-[15px] font-medium text-ink no-underline last:border-b-0 ${i.href === active ? "bg-teal-50" : ""}`}>
                      <NavIcon name={i.icon} className="text-[#3a4456]" />
                      <span className="flex-1">{i.label}</span>
                      {n ? <span className="rounded-full bg-gold-50 px-2 text-xs font-bold text-gold-800">{n}</span> : <ChevronRight size={16} className="text-[#9aa3b2]" aria-hidden />}
                    </Link>
                  );
                })}
              </nav>
            ))}
            <form action="/sign-out" method="post">
              <button className="flex w-full items-center justify-center gap-2 rounded-[14px] border border-line bg-white py-3.5 text-[15px] font-semibold text-coral" type="submit"><Lock size={16} aria-hidden />Sign out</button>
            </form>
            <p className="text-center text-[12.5px] text-muted">Powered by Workforce Suite</p>
          </div>
        </div>
      ) : null}
    </>
  );
}
