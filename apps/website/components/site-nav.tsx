"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Briefcase, Building2, CalendarDays, ChevronDown, GraduationCap, LifeBuoy, Menu, ShieldCheck, Star, Users, Wallet, X } from "lucide-react";
import { APP_URL, CONTACT, PRODUCT_LINKS, RESOURCE_LINKS } from "@/lib/site";

const PRODUCT_ICONS = [
  { Icon: Users, tone: "bg-teal-50 text-teal" },
  { Icon: Wallet, tone: "bg-gold-50 text-gold-800" },
  { Icon: Briefcase, tone: "bg-navy-50 text-navy-700" },
  { Icon: CalendarDays, tone: "bg-green-50 text-green-700" },
  { Icon: Star, tone: "bg-[#efe9f6] text-[#5b3f86]" },
  { Icon: GraduationCap, tone: "bg-coral-50 text-[#a23f22]" },
];
const RESOURCE_ICONS = [LifeBuoy, ShieldCheck, Building2, BadgeCheck];

type MenuName = "product" | "resources" | null;

const navLink = "inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3.5 py-2 text-[15px] font-medium text-[#3a4456] hover:bg-surface hover:text-navy";
const navLinkOn = "inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-surface px-3.5 py-2 text-[15px] font-semibold text-navy";

/** Which nav item the current page belongs to. Only real pages count, so a 404 like /solutions/abc highlights nothing. */
const SECTIONS: Record<string, string> = {
  "/": "home", "/features": "product", "/solutions": "solutions", "/pricing": "pricing",
  "/help": "resources", "/security": "resources", "/about": "resources", "/verify": "resources",
  "/contact": "contact", "/contact/thanks": "contact",
};
function sectionOf(path: string) {
  return SECTIONS[path.replace(/\/+$/, "") || "/"] ?? "none";
}

export function SiteNav() {
  const [open, setOpen] = useState<MenuName>(null);
  const [mobile, setMobile] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const section = sectionOf(usePathname());
  const cls = (key: string) => (section === key ? navLinkOn : navLink);
  const mobileCls = (key: string) => `border-b border-line py-4 font-display text-lg font-bold ${section === key ? "text-teal" : "text-navy"}`;

  // Close the dropdowns on Escape or a click outside the nav.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); setMobile(false); } };
    const onClick = (e: MouseEvent) => { if (navRef.current && !navRef.current.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onClick); };
  }, []);

  // Stop the page scrolling behind the full-screen phone menu.
  useEffect(() => {
    document.body.style.overflow = mobile ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobile]);

  const close = () => { setOpen(null); setMobile(false); };
  const toggle = (m: Exclude<MenuName, null>) => setOpen((cur) => (cur === m ? null : m));

  return (
    <header ref={navRef} className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="mx-auto flex h-16 max-w-300 items-center justify-between gap-2 px-4 min-[360px]:gap-3 min-[360px]:px-5 sm:gap-6 sm:px-8 lg:grid lg:h-18 lg:grid-cols-[1fr_auto_1fr]">
        <Link href="/" onClick={close} className="flex min-w-0 shrink-0 items-center gap-2 min-[360px]:gap-2.5" aria-label="Workforce Suite home">
          <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-navy font-display text-[12px] font-extrabold text-gold min-[360px]:size-9 min-[360px]:rounded-[10px] min-[360px]:text-[13px]">WS</span>
          <span className="whitespace-nowrap font-display text-[14px] font-extrabold tracking-tight text-navy min-[360px]:text-[15px] min-[400px]:text-base sm:text-lg">Workforce Suite</span>
        </Link>

        {/* Laptop and desktop links */}
        <nav aria-label="Main" className="relative hidden justify-center gap-1 lg:flex">
          <Link href="/" className={cls("home")} aria-current={section === "home" ? "page" : undefined} onClick={close}>Home</Link>
          <button type="button" className={cls("product")} aria-haspopup="true" aria-expanded={open === "product"} onClick={() => toggle("product")}>
            Product <ChevronDown size={15} aria-hidden className={`transition ${open === "product" ? "rotate-180" : ""}`} />
          </button>
          <Link href="/solutions" className={cls("solutions")} aria-current={section === "solutions" ? "page" : undefined} onClick={close}>Solutions</Link>
          <Link href="/pricing" className={cls("pricing")} aria-current={section === "pricing" ? "page" : undefined} onClick={close}>Pricing</Link>
          <button type="button" className={cls("resources")} aria-haspopup="true" aria-expanded={open === "resources"} onClick={() => toggle("resources")}>
            Resources <ChevronDown size={15} aria-hidden className={`transition ${open === "resources" ? "rotate-180" : ""}`} />
          </button>
          <Link href="/contact" className={cls("contact")} aria-current={section === "contact" ? "page" : undefined} onClick={close}>Contact</Link>

          {open === "product" ? (
            <div className="absolute left-1/2 top-[calc(100%+14px)] w-160 -translate-x-1/2 rounded-2xl border border-line bg-white p-5 shadow-[0_24px_60px_rgba(20,33,61,.18)]">
              <ul className="grid grid-cols-2 gap-1">
                {PRODUCT_LINKS.map((l, i) => {
                  const { Icon, tone } = PRODUCT_ICONS[i]!;
                  return (
                    <li key={l.href}>
                      <Link href={l.href} onClick={close} className="flex items-start gap-3 rounded-xl p-3 hover:bg-surface">
                        <span className={`grid size-10 shrink-0 place-items-center rounded-[10px] ${tone}`}><Icon size={20} aria-hidden /></span>
                        <span><b className="block text-[15px] text-navy">{l.title}</b><span className="text-[13px] text-muted">{l.text}</span></span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface px-4 py-3 text-sm">
                <span><b className="text-navy">New:</b> USSD access for staff without smartphones</span>
                <Link href="/features" onClick={close} className="font-semibold text-teal">See all features →</Link>
              </div>
            </div>
          ) : null}
          {open === "resources" ? (
            <div className="absolute -right-6 top-[calc(100%+14px)] w-100 rounded-2xl border border-line bg-white p-3 shadow-[0_24px_60px_rgba(20,33,61,.18)]">
              <ul className="grid gap-1">
                {RESOURCE_LINKS.map((l, i) => {
                  const Icon = RESOURCE_ICONS[i]!;
                  return (
                    <li key={l.href}>
                      <Link href={l.href} onClick={close} className="flex items-start gap-3 rounded-xl p-3 hover:bg-surface">
                        <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-navy-50 text-navy-700"><Icon size={20} aria-hidden /></span>
                        <span><b className="block text-[15px] text-navy">{l.title}</b><span className="text-[13px] text-muted">{l.text}</span></span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </nav>

        <div className="flex shrink-0 items-center justify-end gap-1.5 min-[360px]:gap-2">
          <a href={`${APP_URL}/sign-in`} className={navLink.replace("inline-flex", "hidden sm:inline-flex")}>Sign in</a>
          <Link href="/sign-up" onClick={close} className="inline-flex h-10 items-center whitespace-nowrap rounded-[9px] bg-teal px-2.5 text-[14px] font-semibold text-white hover:bg-teal-600 min-[360px]:h-10.5 min-[360px]:px-3.5 min-[400px]:px-4 min-[360px]:text-[15px] sm:px-4.5">Start free</Link>
          <button type="button" className="grid size-10 shrink-0 place-items-center rounded-[10px] border border-line text-navy min-[360px]:size-11 lg:hidden" aria-label={mobile ? "Close menu" : "Open menu"} aria-expanded={mobile} aria-controls="mobile-menu" onClick={() => setMobile((m) => !m)}>
            {mobile ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
          </button>
        </div>
      </div>

      {/* Phone and tablet menu */}
      {mobile ? (
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-16 overflow-y-auto bg-white px-5 pb-8 pt-4 sm:px-8 lg:hidden">
          <nav aria-label="Main" className="mx-auto flex max-w-xl flex-col">
            <Link href="/" onClick={close} className={mobileCls("home")}>Home</Link>
            <details className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-display text-lg font-bold text-navy">Product <ChevronDown size={20} aria-hidden className="transition group-open:rotate-180" /></summary>
              <ul className="grid gap-1 pb-3 sm:grid-cols-2">
                {PRODUCT_LINKS.map((l, i) => {
                  const { Icon, tone } = PRODUCT_ICONS[i]!;
                  return <li key={l.href}><Link href={l.href} onClick={close} className="flex items-center gap-3 rounded-xl p-2.5 hover:bg-surface"><span className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${tone}`}><Icon size={18} aria-hidden /></span><span><b className="block text-[15px] text-navy">{l.title}</b><span className="text-[13px] text-muted">{l.text}</span></span></Link></li>;
                })}
              </ul>
            </details>
            <Link href="/solutions" onClick={close} className={mobileCls("solutions")}>Solutions</Link>
            <Link href="/pricing" onClick={close} className={mobileCls("pricing")}>Pricing</Link>
            <details className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-display text-lg font-bold text-navy">Resources <ChevronDown size={20} aria-hidden className="transition group-open:rotate-180" /></summary>
              <ul className="grid gap-1 pb-3">
                {RESOURCE_LINKS.map((l) => <li key={l.href}><Link href={l.href} onClick={close} className="block rounded-xl p-2.5 hover:bg-surface"><b className="block text-[15px] text-navy">{l.title}</b><span className="text-[13px] text-muted">{l.text}</span></Link></li>)}
              </ul>
            </details>
            <Link href="/contact" onClick={close} className={mobileCls("contact")}>Contact</Link>
            <div className="mt-6 grid gap-3">
              <Link href="/sign-up" onClick={close} className="grid h-12 place-items-center rounded-[10px] bg-teal font-semibold text-white">Start free</Link>
              <a href={`${APP_URL}/sign-in`} className="grid h-12 place-items-center rounded-[10px] border border-[#d5dae1] font-semibold text-ink">Sign in</a>
            </div>
            <p className="mt-6 text-center text-sm text-muted">{CONTACT.email} · {CONTACT.phone}</p>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
