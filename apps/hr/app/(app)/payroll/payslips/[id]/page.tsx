// apps/hr/app/(app)/payroll/payslips/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Employee, Payslip } from "@workforce/db";
import { PrintButton } from "@/components/client";
import { PayslipDoc } from "@/components/payslip";
import { PageHead } from "@/components/ui";
import { idOrNull } from "@/lib/data";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/session";
import { canSeePayroll } from "@/lib/payroll-actor";
import { period } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Payslip" };

/** G7: HR's view of one payslip. */
export default async function PayslipPage({ params }: PageProps<"/payroll/payslips/[id]">) {
  const ctx = await getCtx();
  if (!canSeePayroll(ctx)) redirect("/no-access");
  const id = idOrNull((await params).id);
  const slip = id ? await Payslip.findOne({ _id: id, companyId: ctx.company._id }).lean() : null;
  if (!slip) notFound();
  const emp = await Employee.findById(slip.employeeId).lean();
  if (!emp) notFound();
  return (
    <>
      <div className="no-print"><PageHead title="Payslip" sub={`${emp.name} · ${period(slip.period)}`} crumbs={[{ label: "Payroll", href: "/payroll" }, { label: period(slip.period), href: `/payroll/${slip.period}` }, { label: "Payslip" }]} actions={<PrintButton variant="p" />} /></div>
      <PayslipDoc slip={slip} emp={emp} company={ctx.company} />
    </>
  );
}
