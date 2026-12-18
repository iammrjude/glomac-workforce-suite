// apps/hr/app/(app)/payroll/page.tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/session";
import { canSeePayroll } from "@/lib/payroll-actor";
import { PayrollList } from "./list";

export const instant = false;
export const metadata: Metadata = { title: "Payroll" };

export default async function PayrollPage() {
  const ctx = await getCtx();
  if (!canSeePayroll(ctx)) redirect("/no-access");
  return <PayrollList ctx={ctx} />;
}
