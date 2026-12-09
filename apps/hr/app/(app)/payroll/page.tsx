import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { PayrollList } from "./list";

export const instant = false;
export const metadata: Metadata = { title: "Payroll" };

export default async function PayrollPage() {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  return <PayrollList ctx={ctx} />;
}
