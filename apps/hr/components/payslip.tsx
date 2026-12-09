import type { CompanyDoc, EmployeeDoc } from "@workforce/db";
import { Payslip } from "@workforce/db";
import { naira, staffLabel } from "@/lib/data";
import { dlong, period } from "@/lib/time";

type Slip = { _id: unknown; period: string; gross?: number | null; basic?: number | null; housing?: number | null; transport?: number | null; other?: number | null; paye?: number | null; pension?: number | null; nhf?: number | null; wht?: number | null; coop?: number | null; net?: number | null; paidAt?: Date | null; runId?: unknown };
const n2 = (v: number | null | undefined) => `₦${(v ?? 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** G7: the printable payslip, branded with the company's name and colours. */
export async function PayslipDoc({ slip, emp, company }: { slip: Slip; emp: Pick<EmployeeDoc, "_id" | "name" | "staffNo" | "jobTitle" | "department" | "bankName" | "accountLast4" | "pfa" | "staffType">; company: CompanyDoc }) {
  const year = slip.period.slice(0, 4);
  const ytd = await Payslip.find({ employeeId: emp._id, period: { $gte: `${year}-01`, $lte: slip.period } }).select("gross paye pension").lean();
  const sum = (k: "gross" | "paye" | "pension") => ytd.reduce((a, s) => a + (s[k] ?? 0), 0);
  const earnings: Array<[string, number]> = [["Basic salary", slip.basic ?? 0], ["Housing allowance", slip.housing ?? 0], ["Transport allowance", slip.transport ?? 0], ["Other allowances", slip.other ?? 0]];
  const deductions: Array<[string, number]> = ([
    ["PAYE tax", slip.paye ?? 0], ["Pension — employee 8%", slip.pension ?? 0], ["National Housing Fund 2.5%", slip.nhf ?? 0],
    ["Withholding tax 5%", slip.wht ?? 0], ["Cooperative contribution", slip.coop ?? 0],
  ] as Array<[string, number]>).filter(([, v]) => v > 0);
  const totalDed = deductions.reduce((a, [, v]) => a + v, 0);
  const bank = emp.bankName ? `${emp.bankName} ****${emp.accountLast4}` : "Bank not set";
  const payDate = slip.paidAt ?? new Date(Date.UTC(Number(year), Number(slip.period.slice(5, 7)) - 1, 28));
  const code = `PS-${slip.period.slice(2, 4)}${slip.period.slice(5, 7)}-${(emp.staffNo ?? "").split("-").pop()}`;
  return (
    <article className="card mx-auto w-full max-w-215 p-0! print:border-0 print:shadow-none">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-6 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-[11px] font-display text-[15px] font-extrabold" style={{ background: company.colors?.highlight ?? "#E9B949", color: company.colors?.primary ?? "#14213D" }}>{company.initials}</span>
          <div><b className="block font-display text-[17px] text-navy">{company.name}</b><span className="text-[12.5px] text-muted">{company.address}</span></div>
        </div>
        <div className="text-right"><div className="eyebrow">Payslip</div><b className="font-display text-[18px] text-navy">{period(slip.period)}</b></div>
      </header>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-line px-6 py-5 text-[13.5px] sm:grid-cols-4 sm:px-8">
        {[["Employee", emp.name], ["Staff ID", emp.staffNo], ["Role", emp.jobTitle || staffLabel(emp.staffType)], ["Department", emp.department || "—"], ["Pay date", dlong(payDate)], ["Bank", bank], ["Staff type", staffLabel(emp.staffType)], ["Pension", emp.pfa || "—"]].map(([k, v]) => (
          <div key={k}><dt className="text-[12px] text-muted">{k}</dt><dd className="m-0 font-semibold text-ink">{v}</dd></div>
        ))}
      </dl>
      <div className="grid gap-0 md:grid-cols-2">
        <table className="t border-b border-line md:border-r">
          <thead><tr><th>Earnings</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {earnings.map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">{n2(v)}</td></tr>)}
            <tr><td className="font-bold">Gross pay</td><td className="num font-bold">{n2(slip.gross)}</td></tr>
          </tbody>
        </table>
        <table className="t border-b border-line">
          <thead><tr><th>Deductions</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {deductions.map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">{n2(v)}</td></tr>)}
            <tr><td className="font-bold">Total deductions</td><td className="num font-bold">{n2(totalDed)}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 bg-navy px-6 py-5 text-white sm:px-8">
        <div><b className="block text-[15px]">Net pay</b><span className="text-[12.5px] text-[#c9d2e3]">Paid to {bank} on {dlong(payDate)}</span></div>
        <b className="font-display text-[28px] tabular-nums">{n2(slip.net)}</b>
      </div>
      <div className="grid grid-cols-2 gap-4 px-6 py-5 text-[13px] sm:grid-cols-4 sm:px-8">
        <div><div className="text-muted">Gross so far in {year}</div><b>{naira(sum("gross"))}</b></div>
        <div><div className="text-muted">Tax so far in {year}</div><b>{naira(sum("paye"))}</b></div>
        <div><div className="text-muted">Pension so far</div><b>{naira(sum("pension"))}</b></div>
        <div><div className="text-muted">Employer pension (10%)</div><b>{n2(((slip.basic ?? 0) + (slip.housing ?? 0) + (slip.transport ?? 0)) * 0.1)}</b></div>
      </div>
      <p className="border-t border-line px-6 py-4 text-[12px] text-muted sm:px-8">Generated by Workforce Suite · Code {code}. Tax worked out under the Nigeria Tax Act 2025 bands; ask HR if anything looks wrong.</p>
    </article>
  );
}
