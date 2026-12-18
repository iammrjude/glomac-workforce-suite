// apps/owner-console/app/(console)/usage/page.tsx
import type { Metadata } from "next";
import { AlertTriangle, Download, Smartphone, TrendingUp, Users } from "lucide-react";
import { Badge, Bar, Card, Kpi, KpiGrid, PageHead } from "@/components/ui";
import { Table } from "@/components/ui";
import { CoMark } from "@/components/company";
import { PctBars } from "@/components/charts";
import { gb, MONTHS, seatText } from "@/lib/data";
import { usageData } from "@/lib/usage";
import { requireArea } from "@/lib/session";

export const instant = false;
export const metadata: Metadata = { title: "Usage" };

const MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** O8: how each client uses Workforce Suite. */
export default async function UsagePage() {
  await requireArea("usage");
  const u = await usageData();
  const barTone = (p: number) => (p >= 50 ? undefined : p >= 30 ? "gold" : "coral");
  const fmt = (n: number) => n.toLocaleString("en-NG");
  void MONTHS;
  return (
    <>
      <PageHead title="Usage" sub="How each client uses Workforce Suite · last 30 days"
        actions={<a href="/api/export/usage" className="btn bs" download><Download size={15} aria-hidden />Export</a>} />
      <KpiGrid cols={4}>
        <Kpi icon={Users} tone="teal" label="Active users" value={fmt(u.users)} sub={`${u.people ? Math.round((u.users / u.people) * 100) : 0}% of people managed`} />
        <Kpi icon={TrendingUp} tone="navy" label="Sign-ins this month" value={fmt(u.signIns)}
          sub={u.change === null ? "First month of sign-ins" : u.change === 0 ? `Same as ${MONTH_LONG[u.prevMonth.getUTCMonth()]} so far` : <><b className={u.change >= 0 ? "font-semibold text-teal" : "font-semibold text-coral"}>{u.change >= 0 ? "+" : ""}{u.change}%</b> vs {MONTH_LONG[u.prevMonth.getUTCMonth()]}</>} />
        <Kpi icon={Smartphone} tone="gold" label="Phone" value={`${u.phoneShare}%`} sub="Of all sign-ins" />
        <Kpi icon={AlertTriangle} tone="coral" label="At-risk clients" value={u.atRisk.length} sub={u.atRisk.length ? `Low use for 30 days: ${u.atRisk.map((r) => r.name.replace(/ (Services|Ltd|Processors)$/, "")).join(", ")}` : "No client has low use"} />
      </KpiGrid>
      <div className="grid items-start gap-5 xl:grid-cols-[1.75fr_1fr]">
        <Card title="By company" pad={false}>
          <Table caption="Usage by company"
            cols={[{ label: "Company" }, { label: "People", num: true }, { label: "Seats", num: true, hide: "lg" }, { label: "Active users", className: "min-w-40" }, { label: "Use" }, { label: "Storage", className: "whitespace-nowrap" }]}
            rows={u.usage.map((r) => {
              const bar = <div className="flex items-center gap-2.5"><Bar value={r.share} tone={barTone(r.share)} className="flex-1" label={`${r.name} active users`} /><span className="w-9 text-right text-[13px] tabular-nums">{Math.round(r.share)}%</span></div>;
              const lvl = <Badge tone={r.levelTone}>{r.level}</Badge>;
              return {
                key: r.id, href: `/companies/${r.id}`,
                cells: [<div key="c" className="flex items-center gap-3"><CoMark name={r.name} initials={r.initials} size={34} /><b className="font-semibold">{r.name}</b></div>, fmt(r.people), seatText(r.seats), bar, lvl, <span key="s" className="text-muted">{gb(r.storageMB)}</span>],
                phone: { lead: <CoMark name={r.name} initials={r.initials} size={34} />, title: r.name, sub: `${fmt(r.people)} people · ${gb(r.storageMB)}`, right: lvl, meta: bar },
              };
            })} empty="No client companies yet." />
        </Card>
        <Card title="Features used" sub="Share of companies using each, this month">
          <PctBars items={u.features} />
        </Card>
      </div>
    </>
  );
}
