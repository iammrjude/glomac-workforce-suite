"use client";

import { useMemo, useState } from "react";
import { BookOpen, CalendarDays, ChevronDown, CreditCard, GraduationCap, Search, ShieldCheck, Wallet } from "lucide-react";

type Topic = { id: string; title: string; faqs: Array<[string, string]> };
const ICONS = { "getting-started": BookOpen, leave: CalendarDays, payroll: Wallet, programmes: GraduationCap, billing: CreditCard, security: ShieldCheck } as const;

export function HelpSearch({ topics }: { topics: Topic[] }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return topics;
    return topics.map((tp) => ({ ...tp, faqs: tp.faqs.filter(([a, b]) => `${a} ${b}`.toLowerCase().includes(t)) })).filter((tp) => tp.faqs.length);
  }, [q, topics]);
  const count = shown.reduce((n, t) => n + t.faqs.length, 0);
  return (
    <div className="flex flex-col gap-8">
      <div className="mx-auto w-full max-w-[640px]">
        <label htmlFor="help-q" className="sr-only">Search help</label>
        <div className="flex h-14 items-center gap-3 rounded-2xl border border-[#d5dae1] bg-white px-4 shadow-[0_8px_24px_rgba(20,33,61,.06)] focus-within:border-teal">
          <Search size={20} className="text-muted" aria-hidden />
          <input id="help-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for answers, e.g. payslips" className="h-full w-full bg-transparent text-base outline-none" />
        </div>
        <p aria-live="polite" className="mt-2 text-center text-sm text-muted">{q ? (count ? `${count} answer${count === 1 ? "" : "s"} found` : "No answers found. Try another word, or contact support below.") : ""}</p>
      </div>
      <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
        <nav aria-label="Help topics" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1">
            {topics.map((t) => {
              const Icon = ICONS[t.id as keyof typeof ICONS] ?? BookOpen;
              return <li key={t.id}><a href={`#${t.id}`} className="flex items-center gap-2.5 rounded-xl border border-line bg-white px-3 py-2.5 text-sm font-semibold text-navy hover:border-teal lg:border-0 lg:bg-transparent lg:hover:bg-surface"><Icon size={18} className="text-teal" aria-hidden />{t.title}</a></li>;
            })}
          </ul>
        </nav>
        <div className="flex flex-col gap-10">
          {shown.map((t) => (
            <section key={t.id} id={t.id} aria-labelledby={`${t.id}-h`}>
              <h2 id={`${t.id}-h`} className="font-display text-[22px] font-extrabold">{t.title}</h2>
              <div className="mt-3 divide-y divide-line rounded-[14px] border border-line bg-white">
                {t.faqs.map(([qq, a]) => (
                  <details key={qq} className="group px-5 py-4" open={Boolean(q)}>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink">{qq}<ChevronDown size={18} className="shrink-0 text-muted transition group-open:rotate-180" aria-hidden /></summary>
                    <p className="mt-2 leading-relaxed text-muted">{a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
