import type { Metadata } from "next";
import { Download } from "lucide-react";
import { Card, Kpi, KpiGrid, PageHead } from "@/components/ui";
import { AutoSubmitSelect } from "@/components/client";
import { HBars, StackColumns } from "@/components/charts";
import { GROUPS, workforce } from "@/lib/analytics";
import { nairaShort, sp } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { period } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Workforce analytics" };

/** I6: workforce analytics for owner, HR and auditors. */
export default async function AnalyticsPage({ searchParams }: PageProps<"/analytics">) {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  const m = sp((await searchParams).m);
  const months = [3, 6, 12].find((x) => String(x) === m) ?? 12;
  const w = await workforce(ctx.company._id, months);
  const one = (n: number) => (Math.round(n * 10) / 10).toString();
  return (
    <>
      <PageHead title="Workforce analytics" sub={`All staff types at ${ctx.company.name}`} actions={<>
        <form action="/analytics"><AutoSubmitSelect name="m" value={String(months)} label="Period" options={[["3", "Last 3 months"], ["6", "Last 6 months"], ["12", "Last 12 months"]]} /><noscript><button className="btn bs">Show</button></noscript></form>
        <a className="btn bs" href={`/api/export/analytics?m=${months}`}><Download size={16} aria-hidden />Export</a>
      </>} />
      <KpiGrid cols={5}>
        <Kpi label="Headcount" value={w.headcount} sub={`${w.change >= 0 ? "+" : ""}${w.change} in ${months} months`} />
        <Kpi label="Turnover" value={`${one(w.turnover)}%`} sub={`${w.leavers} leaver${w.leavers === 1 ? "" : "s"} in ${months} months`} tone="coral" />
        <Kpi label="Average tenure" value={`${one(w.tenure)} yrs`} sub="Full-time staff" tone="navy" />
        <Kpi label="Hires" value={w.hires} sub="From the hiring pipeline" tone="gold" />
        <Kpi label="Leave taken" value={`${w.leaveDays} days`} sub={`${one(w.leavePer)} per person`} />
      </KpiGrid>
      <Card title="Headcount by staff type" sub="At the end of each month">
        <StackColumns label="Headcount by staff type" data={w.series} series={GROUPS} />
      </Card>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Monthly cost by department" sub={w.costPeriod ? `${period(w.costPeriod)} payroll: gross pay plus employer pension, NSITF and ITF` : "Run a payroll to see costs"}>
          {w.costs.length ? <HBars items={w.costs} format={nairaShort} /> : <p className="text-[14px] text-muted">No payroll yet.</p>}
        </Card>
        <Card title="People by department">
          <HBars items={w.byDept} color="#23365e" />
        </Card>
      </div>
    </>
  );
}
