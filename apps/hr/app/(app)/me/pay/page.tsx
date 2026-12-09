import type { Metadata } from "next";
import Link from "next/link";
import { Payslip } from "@workforce/db";
import { Card, Kpi, KpiGrid, PageHead, Table } from "@/components/ui";
import { naira } from "@/lib/data";
import { requireEmployee } from "@/lib/session";
import { dshort, period } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "My pay" };

/** B4: my payslips and totals for the year. */
export default async function MyPayPage() {
  const ctx = await requireEmployee();
  const e = ctx.employee;
  const slips = await Payslip.find({ companyId: ctx.company._id, employeeId: e._id, paidAt: { $ne: null } }).sort({ period: -1 }).limit(24).lean();
  const year = slips[0]?.period.slice(0, 4) ?? String(new Date().getFullYear());
  const thisYear = slips.filter((s) => s.period.startsWith(year));
  const sum = (k: "gross" | "paye" | "pension") => thisYear.reduce((a, s) => a + (s[k] ?? 0), 0);
  const intern = ["intern", "nysc", "apprentice"].includes(e.staffType ?? "");
  return (
    <>
      <PageHead title={intern ? "My stipend" : "My pay"} sub={[e.bankName ? `${e.bankName} ****${e.accountLast4}` : "Bank not set yet", e.pfa].filter(Boolean).join(" · ")} />
      <KpiGrid>
        <Kpi label="Net pay this month" value={naira(slips[0]?.net)} sub={slips[0] ? `Paid ${dshort(slips[0].paidAt)}` : "No payslips yet"} />
        <Kpi tone="navy" label={`Gross so far in ${year}`} value={naira(sum("gross"))} sub={`${thisYear.length} month${thisYear.length === 1 ? "" : "s"}`} />
        <Kpi tone="gold" label={`Tax so far in ${year}`} value={naira(sum("paye"))} sub={`PAYE to ${ctx.company.state || "Lagos"} State`} />
        <Kpi tone="green" label="Pension so far" value={naira(sum("pension"))} sub={intern ? "Not deducted for interns" : `You 8% + ${ctx.company.name.split(" ")[0]} 10%`} />
      </KpiGrid>
      {!slips.length ? (
        <Card title="No payslips yet">
          <p className="text-[14.5px] text-[#3a4456]">Welcome, {e.name.split(" ")[0]}! Your first payslip will appear here after your first payday on the 28th.</p>
          <p className="mt-4 text-[13px] font-semibold text-ink">Before payday</p>
          <ul className="mt-2 flex flex-col gap-2 text-[14px]">
            {([["Bank details added", !!e.bankName && !!e.accountLast4], ...(intern ? [] : [["Pension provider chosen", !!e.pfa] as [string, boolean]])] as Array<[string, boolean]>).map(([l, ok]) => <li key={l} className="flex items-center gap-2"><span className={ok ? "text-teal" : "text-coral"} aria-hidden>{ok ? "✓" : "•"}</span>{l}{ok ? "" : " — not yet"}</li>)}
          </ul>
          {!e.bankName || (!intern && !e.pfa) ? <Link href="/me/profile/edit" className="btn bp mt-4">Finish my details</Link> : null}
        </Card>
      ) : null}
      <Card title="Payslips" pad={false}>
        <Table
          cols={[{ label: "Month" }, { label: "Gross", num: true }, { label: "Tax", num: true, hide: "md" }, { label: "Pension and NHF", num: true, hide: "lg" }, { label: "Net pay", num: true }, { label: "" }]}
          rows={slips.map((s) => ({
            key: String(s._id), href: `/me/pay/${s._id}`,
            cells: [<b key="m" className="font-semibold">{period(s.period)}</b>, naira(s.gross), naira(s.paye), naira((s.pension ?? 0) + (s.nhf ?? 0)), <b key="n">{naira(s.net)}</b>, <Link key="v" href={`/me/pay/${s._id}`} className="btn bs sm">View</Link>],
            phone: { title: period(s.period), sub: `Gross ${naira(s.gross)} · tax ${naira(s.paye)}`, right: <b className="tabular-nums">{naira(s.net)}</b> },
          }))}
          empty="Your payslips will show here after your first payday."
        />
      </Card>
      <div className="note navy">Changing your bank details needs HR approval and an ID check. <Link href="/me/profile#pay" className="font-semibold">Request a change</Link></div>
    </>
  );
}
