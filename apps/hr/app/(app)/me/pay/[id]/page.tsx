import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Payslip } from "@workforce/db";
import { PrintButton } from "@/components/client";
import { PayslipDoc } from "@/components/payslip";
import { PageHead } from "@/components/ui";
import { idOrNull } from "@/lib/data";
import { requireEmployee } from "@/lib/session";
import { period } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Payslip" };

export default async function MyPayslipPage({ params }: PageProps<"/me/pay/[id]">) {
  const ctx = await requireEmployee();
  const id = idOrNull((await params).id);
  const slip = id ? await Payslip.findOne({ _id: id, companyId: ctx.company._id, employeeId: ctx.employee._id, paidAt: { $ne: null } }).lean() : null;
  if (!slip) notFound();
  return (
    <>
      <div className="no-print"><PageHead title="Payslip" crumbs={[{ label: "My pay", href: "/me/pay" }, { label: period(slip.period) }]} actions={<PrintButton variant="p" />} /></div>
      <PayslipDoc slip={slip} emp={ctx.employee} company={ctx.company} />
    </>
  );
}
