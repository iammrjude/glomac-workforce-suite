import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Download, FileText, Plus, TrendingUp, Users } from "lucide-react";
import { Plan, PlatformEvent } from "@workforce/db";
import { Card, Kpi, KpiGrid, LinkBtn, PageHead, Table } from "@/components/ui";
import { CoMark, CoWho, PlanBadge, StatusBadge } from "@/components/company";
import { MrrBars, ShareBar } from "@/components/charts";
import { EVENT_ICON } from "@/components/events";
import { byValue, clientRows, monthYear, naira, nairaShort, PLAN_COLOR, PLAN_ORDER, seatText } from "@/lib/data";
import { liveMrr, monthLabel, mrrHistory } from "@/lib/metrics";
import { requireArea } from "@/lib/session";
import { when } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Business overview" };


/** O1: business overview. */
export default async function OverviewPage() {
  const ctx = await requireArea("overview");
  const [rows, plans, events] = await Promise.all([clientRows(), Plan.find().lean(), PlatformEvent.find().sort({ createdAt: -1 }).limit(5).lean()]);
  const history = await mrrHistory(rows);
  const mrr = liveMrr(rows);
  const prev = history.at(-2)!;
  const change = mrr - prev.value;
  const paying = rows.filter((r) => r.monthly > 0 && r.status !== "suspended");
  const free = rows.filter((r) => r.planKey === "free" && r.status !== "trial").length;
  const trials = rows.filter((r) => r.status === "trial").length;
  const late = rows.filter((r) => r.overdue > 0);
  const people = rows.reduce((s, r) => s + r.people, 0);
  const byPlan = plans.filter((p) => p.key !== "free").map((p) => ({ key: p.key, name: p.name, value: paying.filter((r) => r.planKey === p.key && r.status !== "trial").reduce((s, r) => s + r.monthly, 0) })).sort((a, b) => PLAN_ORDER.indexOf(a.key) - PLAN_ORDER.indexOf(b.key));
  const top = [...rows].sort(byValue).slice(0, 8);
  const now = new Date();
  return (
    <>
      <PageHead title="Business overview" sub={`Workforce Suite by Glomac · ${now.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Lagos" })}`}
        actions={<><LinkBtn href="/api/export/companies" icon={Download} prefetch={false}>Export</LinkBtn>{ctx.can("companiesEdit") ? <LinkBtn variant="p" href="/companies/new" icon={Plus}>Add company</LinkBtn> : null}</>} />
      <KpiGrid>
        <Kpi icon={TrendingUp} label="Monthly recurring revenue" value={nairaShort(mrr)} sub={<><span className={change >= 0 ? "up" : "dn"}>{change >= 0 ? "+" : "−"}{nairaShort(Math.abs(change))}</span> vs {monthLabel(prev.key, "long")}</>} />
        <Kpi icon={FileText} tone="navy" label="Paying companies" value={paying.length} sub={`${free} on Free · ${trials} on trial`} href="/companies" />
        <Kpi icon={AlertTriangle} tone="coral" label="Overdue" value={naira(late.reduce((s, r) => s + r.overdue, 0))} sub={late.length ? `${late.length} compan${late.length === 1 ? "y" : "ies"} · oldest ${Math.max(...late.map((r) => r.oldestLate))} days` : "Nothing overdue"} href={ctx.can("invoices") ? "/invoices?f=overdue" : undefined} />
        <Kpi icon={Users} tone="gold" label="People managed" value={people.toLocaleString("en-NG")} sub="Across all workspaces" />
      </KpiGrid>
      <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card title="Monthly recurring revenue" sub="Before VAT · trials not counted"><MrrBars data={history} /></Card>
        <Card title="Revenue by plan">
          <ShareBar parts={byPlan.map((p) => ({ key: p.key, label: p.name, value: p.value, color: PLAN_COLOR[p.key] ?? "#9aa3b2", text: `${naira(p.value)} · ${mrr ? Math.round((p.value / mrr) * 100) : 0}%` }))} />
        </Card>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <Card title="Client companies" pad={false} action={<Link href="/companies">All {rows.length}</Link>}>
          <Table caption="Client companies"
            cols={[{ label: "Company" }, { label: "Plan" }, { label: "People", num: true }, { label: "Seats", num: true, hide: "lg" }, { label: "Monthly", num: true }, { label: "Status" }, { label: "Since", hide: "lg" }]}
            rows={top.map((r) => ({
              key: r.id, href: `/companies/${r.id}`,
              cells: [<CoWho key="c" id={r.id} name={r.name} initials={r.initials} sub={[r.owner, r.state].filter(Boolean).join(" · ")} />, <PlanBadge key="p" planKey={r.planKey} name={r.planName} />, r.people, seatText(r.seats), r.monthly ? naira(r.monthly) : "—", <StatusBadge key="s" status={r.status} />, monthYear(r.since)],
              phone: { lead: <CoMark name={r.name} initials={r.initials} />, title: r.name, sub: [r.owner, r.state].filter(Boolean).join(" · "), kv: [["Plan", <PlanBadge key="p" planKey={r.planKey} name={r.planName} />], ["People", r.people], ["Seats", seatText(r.seats)], ["Monthly", r.monthly ? naira(r.monthly) : "—"], ["Status", <StatusBadge key="s" status={r.status} />], ["Since", monthYear(r.since)]] },
            }))} />
        </Card>
        <Card title="Recent activity" id="activity" action={<Link href="/activity">All activity</Link>}>
          {events.length ? (
            <ul className="list">
              {events.map((e) => {
                const I = EVENT_ICON[e.kind ?? ""] ?? FileText;
                return (
                  <li key={String(e._id)}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-[#3a4456]"><I size={15} aria-hidden /></span>
                    <span className="min-w-0 flex-1 text-[14px]">{e.text}</span>
                    <span className="shrink-0 text-[12.5px] text-muted">{when(e.createdAt as Date)}</span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-muted">Nothing yet.</p>}
        </Card>
      </div>
    </>
  );
}
