import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Company, PlatformEvent } from "@workforce/db";
import { Card, Chips, PageHead } from "@/components/ui";
import { EVENT_ICON, MONEY_EVENTS } from "@/components/events";
import { getCtx } from "@/lib/session";
import { sp } from "@/lib/data";
import { dmed, when } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Activity" };

const KINDS: Array<[string, string, string[]]> = [
  ["", "Everything", []], ["money", "Payments and invoices", MONEY_EVENTS], ["clients", "Clients", ["trial", "people", "company"]], ["platform", "Licences, support and settings", ["licence", "support", "settings"]],
];
const PER = 50;

/** Everything that happened across the platform, newest first. */
export default async function ActivityPage({ searchParams }: PageProps<"/activity">) {
  const ctx = await getCtx();
  const q = await searchParams;
  const money = ctx.can("invoices");
  const kinds = KINDS.filter(([k]) => money || k !== "money");
  const k = kinds.find(([x]) => x === sp(q.k)) ?? kinds[0]!;
  const page = Math.max(1, Math.floor(Number(sp(q.page)) || 1));
  const filter: Record<string, unknown> = {};
  if (k[2].length) filter.kind = { $in: k[2] };
  if (!money) filter.kind = { ...(filter.kind as object), $nin: MONEY_EVENTS };
  const [events, count] = await Promise.all([PlatformEvent.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PER).limit(PER).lean(), PlatformEvent.countDocuments(filter)]);
  const names = new Map((await Company.find({ _id: { $in: events.map((e) => e.companyId).filter(Boolean) } }).select("name").lean()).map((c) => [String(c._id), c.name]));
  const href = (p: number) => `/activity?${new URLSearchParams({ ...(k[0] ? { k: k[0] } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;
  return (
    <>
      <PageHead title="Activity" sub="Everything that happened across Workforce Suite, newest first" />
      <Chips label="Show" items={kinds.map(([key, label]) => ({ label, href: key ? `/activity?k=${key}` : "/activity", on: key === k[0] }))} />
      <Card pad>
        {events.length ? (
          <ul className="list">
            {events.map((e) => {
              const I = EVENT_ICON[e.kind ?? ""] ?? FileText;
              const co = e.companyId ? names.get(String(e.companyId)) : null;
              return (
                <li key={String(e._id)} className="items-start!">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-[#3a4456]"><I size={15} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px]">{e.text}</span>
                    <span className="text-[12.5px] text-muted">{[co && ctx.can("companies") ? <Link key="c" href={`/companies/${e.companyId}`}>{co}</Link> : co, e.by ? `by ${e.by}` : null, dmed(e.createdAt)].filter(Boolean).map((x, i) => <span key={i}>{i ? " · " : ""}{x}</span>)}</span>
                  </span>
                  <span className="shrink-0 text-[12.5px] text-muted">{when(e.createdAt)}</span>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-muted">Nothing here yet.</p>}
        {count > PER ? (
          <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-sm">
            <span className="text-muted">Showing {(page - 1) * PER + 1}–{Math.min(count, page * PER)} of {count}</span>
            <span className="flex gap-2">{page > 1 ? <Link className="btn bs" href={href(page - 1)}>Newer</Link> : null}{page * PER < count ? <Link className="btn bs" href={href(page + 1)}>Older</Link> : null}</span>
          </nav>
        ) : null}
      </Card>
    </>
  );
}
