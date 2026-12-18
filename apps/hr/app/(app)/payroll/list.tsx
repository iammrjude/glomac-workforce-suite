// apps/hr/app/(app)/payroll/list.tsx
import Link from "next/link";
import { CalendarDays, Landmark, Play, Receipt, Wallet } from "lucide-react";
import { nextPayday, PayrollRun, Payslip, rulesOf } from "@workforce/db";
import { Badge, Card, Kpi, KpiGrid, LinkBtn, PageHead, Table } from "@/components/ui";
import { naira, nairaShort, PAYROLL_STEP } from "@/lib/data";
import { remittances } from "@/lib/payroll";
import type { Ctx } from "@/lib/session";
import { dshort, period } from "@/lib/time";

/** G5: every payroll run, with the next one to start and what must be remitted. */
export async function PayrollList({ ctx }: { ctx: Ctx }) {
  const cid = ctx.company._id;
  const runs = await PayrollRun.find({ companyId: cid }).sort({ period: -1 }).limit(24).lean();
  const now = new Date();
  const thisPeriod = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const hasThis = runs.some((r) => r.period === thisPeriod);
  const year = String(now.getUTCFullYear());
  const paidThisYear = runs.filter((r) => r.status === "paid" && r.period.startsWith(year));
  const lastYear = runs.filter((r) => r.period.startsWith(String(now.getUTCFullYear() - 1)));
  const avg = (l: typeof runs) => (l.length ? l.reduce((a, r) => a + (r.gross ?? 0), 0) / l.length : 0);
  const change = avg(lastYear) ? ((avg(paidThisYear) - avg(lastYear)) / avg(lastYear)) * 100 : 0;
  const latestPaid = runs.find((r) => r.status === "paid");
  const nhf = latestPaid ? (await Payslip.find({ runId: latestPaid._id }).select("nhf").lean()).reduce((a, s) => a + (s.nhf ?? 0), 0) : 0;
  const rem = latestPaid ? remittances(latestPaid.period, latestPaid, nhf, ctx.company.state ?? "Lagos") : [];
  const canRun = ctx.role === "owner" || ctx.role === "hr";
  const monthName = now.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  const rows = [
    ...(!hasThis ? [{ key: "next", href: canRun ? "/payroll/new" : undefined, cells: [<b key="p">{period(thisPeriod)}</b>, "—", "—", <Badge key="s" tone="gray">Not started</Badge>, canRun ? <LinkBtn key="a" small href="/payroll/new">Start</LinkBtn> : null], phone: { title: period(thisPeriod), sub: "Not started", right: <Badge tone="gray">Not started</Badge> } }] : []),
    ...runs.map((r) => {
      const [st, tone] = PAYROLL_STEP[r.status] ?? ["—", "gray"];
      return {
        key: String(r._id), href: `/payroll/${r.period}`,
        cells: [<span key="p"><Link href={`/payroll/${r.period}`} className="block font-semibold">{period(r.period)}</Link><span className="text-[12.5px] text-muted">{r.status === "paid" ? `Paid ${dshort(r.paidAt ?? r.payDate)}` : `Pay date ${dshort(r.payDate)}`}</span></span>, naira(r.gross), naira(r.net), <Badge key="s" tone={tone}>{st}</Badge>, <Link key="o" href={`/payroll/${r.period}`} className="btn bs sm">Open</Link>],
        phone: { title: period(r.period), sub: `Net ${naira(r.net)} · ${r.headcount} people`, right: <Badge tone={tone}>{st}</Badge> },
      };
    }),
  ];
  return (
    <>
      <PageHead title="Payroll" sub="Monthly pay with Nigerian PAYE, pension, NHF, NSITF and ITF" actions={canRun ? <><LinkBtn href="/settings/salary">Salary structures</LinkBtn>{!hasThis ? <LinkBtn variant="p" href="/payroll/new" icon={Play}>Start {monthName} run</LinkBtn> : null}</> : undefined} />
      <KpiGrid>
        <Kpi icon={Wallet} label={`Paid in ${year}`} value={nairaShort(paidThisYear.reduce((a, r) => a + (r.net ?? 0), 0))} sub={`Net, ${paidThisYear.length} run${paidThisYear.length === 1 ? "" : "s"}`} />
        <Kpi icon={Landmark} tone="navy" label="Average monthly gross" value={nairaShort(avg(paidThisYear))} sub={lastYear.length ? <>on {now.getUTCFullYear() - 1} <span className={change >= 0 ? "up" : "dn"}>{change >= 0 ? "+" : ""}{change.toFixed(0)}%</span></> : "This year"} />
        <Kpi icon={Receipt} tone="gold" label="PAYE this year" value={nairaShort(paidThisYear.reduce((a, r) => a + (r.paye ?? 0), 0))} sub="From paid runs" />
        <Kpi icon={CalendarDays} tone="green" label="Next pay date" value={dshort(runs.find((r) => r.status !== "paid")?.payDate ?? nextPayday(rulesOf(ctx.company).payday))} sub={runs.find((r) => r.status !== "paid") ? "Run in progress" : "Not started"} />
      </KpiGrid>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card title="Payroll runs" pad={false}>
          <Table cols={[{ label: "Run" }, { label: "Gross", num: true, hide: "md" }, { label: "Net", num: true }, { label: "Status" }, { label: "" }]} rows={rows} empty="No payroll runs yet." />
        </Card>
        <Card title={latestPaid ? `Remittances due (${period(latestPaid.period).split(" ")[0]})` : "Remittances"}>
          {rem.length ? (
            <ul className="list">
              {rem.map((r) => { const filed = latestPaid?.remittances?.some((x) => x.key === r.key); return <li key={r.key} className="justify-between text-[14px]"><span className="min-w-0"><b className="block font-semibold">{r.name}</b><span className="text-[12.5px] text-muted">{filed ? "Filed" : `Due ${dshort(r.due)}`}</span></span><b className="tabular-nums">{naira(r.amount)}</b></li>; })}
              <li className="justify-between text-[14px]"><span><b className="block font-semibold">ITF (yearly, 1%)</b><span className="text-[12.5px] text-muted">Due 1 Apr {now.getUTCFullYear() + 1}</span></span><b className="tabular-nums">{nairaShort(avg(paidThisYear) * 12 * 0.01)}</b></li>
            </ul>
          ) : <p className="text-[14px] text-muted">Remittances show after your first paid run.</p>}
          <p className="mt-4 text-[12px] text-muted">Due dates follow common practice. Ask your accountant to confirm them for your state.</p>
        </Card>
      </div>
    </>
  );
}
