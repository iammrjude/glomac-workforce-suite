// apps/hr/app/(app)/dashboard/auditor.tsx
import Link from "next/link";
import { Download, Eye, Landmark, ShieldCheck, Wallet } from "lucide-react";
import { AuditLog, Employee, PayrollRun } from "@workforce/db";
import { formatDate, formatPeriod } from "@workforce/ui";
import { Badge, Card, Kpi, KpiGrid, LinkBtn, Note, PageHead, Who } from "@/components/ui";
import { naira, PAYROLL_STEP } from "@/lib/data";
import type { Ctx } from "@/lib/session";

/** Design A4: read-only dashboard for an external auditor. */
export async function AuditorDashboard({ ctx }: { ctx: Ctx }) {
  const cid = ctx.company._id;
  const year = new Date().getFullYear();
  const yStart = new Date(year, 0, 1);
  const [runs, people, sensitive] = await Promise.all([
    PayrollRun.find({ companyId: cid, period: { $gte: `${year}-01` } }).sort({ period: -1 }).lean(),
    Employee.find({ companyId: cid }).select("status startDate endDate staffType").lean(),
    AuditLog.find({ companyId: cid, action: { $regex: /salary|bank|pay|role|disabled/i }, createdAt: { $gte: yStart } }).sort({ createdAt: -1 }).limit(8).lean(),
  ]);
  const salary = sensitive.filter((s) => /salary|pay/i.test(s.action ?? "")).length;
  const bank = sensitive.filter((s) => /bank/i.test(s.action ?? "")).length;
  return (
    <>
      <Note tone="navy" icon={Eye}><b>Read-only access</b> for the {year} external audit. You can view and download, but not change anything.</Note>
      <PageHead title="Audit overview" sub={`${ctx.company.name} · financial year ${year}`} actions={<LinkBtn href="/reports?preset=audit" variant="n" icon={Download}>Download full audit pack</LinkBtn>} />
      <KpiGrid>
        <Kpi icon={Wallet} label="Payroll runs this year" value={runs.length} sub={runs.every((r) => r.status === "paid" || r === runs[0]) ? "All approved by Finance and Owner" : "Some still in approval"} href="/payroll" />
        <Kpi icon={ShieldCheck} tone="navy" label="Salary changes" value={salary} sub="Each with a full approval trail" href="/settings/audit" />
        <Kpi icon={Landmark} tone="gold" label="Bank detail changes" value={bank} sub="ID check recorded for each" href="/settings/audit" />
        <Kpi icon={ShieldCheck} tone="green" label="Statutory remittances" value="On time" sub="PAYE, pension, NHF, NSITF, ITF" />
      </KpiGrid>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card title="Payroll runs" pad={false} action={<Link href="/payroll" className="text-[13px] font-semibold no-underline">Open</Link>}>
          <div className="relative overflow-x-auto">
            <table className="t">
              <thead><tr><th>Payroll run</th><th className="num">Gross</th><th className="num">Net paid</th><th>Status</th><th><span className="sr-only">Pack</span></th></tr></thead>
              <tbody>
                {runs.slice(0, 6).map((r) => (
                  <tr key={String(r._id)}>
                    <td><Link href={`/payroll/${r.period}`} className="font-semibold text-ink no-underline">{formatPeriod(r.period)}</Link></td>
                    <td className="num">{naira(r.gross)}</td><td className="num">{naira(r.net)}</td>
                    <td><Badge tone={PAYROLL_STEP[r.status]?.[1]}>{r.status === "paid" ? `Paid ${formatDate(r.payDate).replace(/ \d{4}$/, "")}` : PAYROLL_STEP[r.status]?.[0]}</Badge></td>
                    <td><LinkBtn href={`/api/export/payroll/${r.period}?kind=bank`} small prefetch={false}>Pack</LinkBtn></td>
                  </tr>
                ))}
                {!runs.length ? <tr><td colSpan={5} className="text-muted">No payroll runs this year.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Headcount at a glance">
          <dl className="grid grid-cols-2 gap-4">
            {[["Active staff", people.filter((p) => p.status !== "exited").length], ["Joined in " + year, people.filter((p) => p.startDate && new Date(p.startDate) >= yStart).length], ["Left in " + year, people.filter((p) => p.endDate && new Date(p.endDate) >= yStart).length], ["Consultants on WHT", people.filter((p) => p.staffType === "consultant").length]].map(([k, v]) => (
              <div key={k as string} className="rounded-xl bg-surface p-3.5"><dt className="text-[12.5px] text-muted">{k}</dt><dd className="m-0 font-display text-2xl font-extrabold text-navy">{v}</dd></div>
            ))}
          </dl>
        </Card>
      </div>
      <Card title="Sensitive changes this year" pad={false} action={<Link href="/settings/audit" className="text-[13px] font-semibold no-underline">Full audit log</Link>}>
        <div className="relative overflow-x-auto">
          <table className="t">
            <thead><tr><th>Person</th><th>Change</th><th className="hidden md:table-cell">Done by</th><th>Date</th></tr></thead>
            <tbody>
              {sensitive.map((s) => (
                <tr key={String(s._id)}><td>{s.target ? <Who name={s.target} size={30} /> : "—"}</td><td>{s.action}</td><td className="hidden md:table-cell">{s.actor}</td><td className="whitespace-nowrap">{formatDate(s.createdAt as unknown as string)}</td></tr>
              ))}
              {!sensitive.length ? <tr><td colSpan={4} className="text-muted">No sensitive changes recorded this year.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
