// apps/hr/app/(app)/payroll/new/page.tsx
import type { Metadata } from "next";
import { TriangleAlert } from "lucide-react";
import { Employee, paydayIn, PayrollRun, rulesOf, Timesheet } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { PayrollList } from "../list";
import { prepareRun } from "../actions";
import { period as fmt } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Start a payroll run" };

/** M6: start a payroll run. */
export default async function NewPayrollPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const cid = ctx.company._id;
  const now = new Date();
  const periods = [0, 1, -1].map((k) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; });
  const taken = new Set((await PayrollRun.find({ companyId: cid, period: { $in: periods }, status: { $ne: "draft" } }).select("period").lean()).map((r) => r.period));
  const open = periods.filter((p) => !taken.has(p));
  const [people, noBank, waiting] = await Promise.all([
    Employee.countDocuments({ companyId: cid, status: { $ne: "exited" }, monthlyGross: { $gt: 0 } }),
    Employee.find({ companyId: cid, status: { $ne: "exited" }, monthlyGross: { $gt: 0 }, $or: [{ bankName: "" }, { accountLast4: "" }] }).select("name").lean(),
    Timesheet.countDocuments({ companyId: cid, status: "submitted" }),
  ]);
  const issues = [noBank.length ? `${noBank.length} ${noBank.length === 1 ? "person has" : "people have"} no bank details (${noBank.slice(0, 3).map((n) => n.name).join(", ")}${noBank.length > 3 ? "…" : ""})` : "", waiting ? `${waiting} timesheet${waiting === 1 ? " is" : "s are"} still waiting for approval` : ""].filter(Boolean);
  /* Default pay date: the company's payday (Settings → Company). */
  const pay = paydayIn(now.getUTCFullYear(), now.getUTCMonth(), rulesOf(ctx.company).payday).toISOString().slice(0, 10);
  return (
    <>
      <PayrollList ctx={ctx} />
      <Dialog title="Start a payroll run" sub="We work out everyone’s pay from their current monthly gross and staff type" close="/payroll" footer={<><LinkBtn href="/payroll">Cancel</LinkBtn><Submit form="run" pending="Preparing…" disabled={!open.length}>Prepare payroll</Submit></>}>
        <form id="run" action={prepareRun} className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="field"><label htmlFor="period">Pay period</label><select id="period" name="period" className="inp">{open.map((p) => <option key={p} value={p}>{fmt(p)}</option>)}</select>{!open.length ? <span className="err">Recent months already have runs.</span> : null}</div>
            <div className="field"><label htmlFor="payDate">Pay date</label><input id="payDate" name="payDate" type="date" className="inp" defaultValue={pay} /></div>
          </div>
          <div className="sec-title">Included</div>
          <ul className="list text-[14px]">
            <li>{people} {people === 1 ? "person" : "people"} on the payroll</li>
            <li>PAYE (Nigeria Tax Act 2025 bands), pension 8%, NHF 2.5%, consultant WHT 5%</li>
            <li>Cooperative deductions for members</li>
            <li className="text-muted">Overtime (paid at the rate set in Settings → Company) and bonuses: add them to the person’s pay before preparing</li>
          </ul>
          {issues.length ? <div className="note"><TriangleAlert size={16} aria-hidden className="mt-0.5 flex-none" /><span><b>{issues.length} thing{issues.length === 1 ? "" : "s"} to check first:</b> {issues.join("; ")}.</span></div> : null}
        </form>
      </Dialog>
    </>
  );
}
