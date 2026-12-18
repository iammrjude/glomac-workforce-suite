// apps/hr/app/(app)/dashboard/page.tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Employee } from "@workforce/db";
import { getCtx, isStaffLike } from "@/lib/session";
import { HrDashboard } from "./hr";
import { OwnerDashboard } from "./owner";
import { ManagerDashboard } from "./manager";
import { AuditorDashboard } from "./auditor";
import { DayOne } from "./day-one";

export const instant = false;

export const metadata: Metadata = { title: "Dashboard" };

/** A1–A4 and O1: each role gets its own dashboard; a brand-new workspace gets the "day one" checklist. */
export default async function DashboardPage() {
  const ctx = await getCtx();
  if (isStaffLike(ctx.role)) redirect("/me");
  if (ctx.role === "manager") return <ManagerDashboard ctx={ctx} />;
  if (ctx.role === "auditor") return <AuditorDashboard ctx={ctx} />;
  const people = await Employee.countDocuments({ companyId: ctx.company._id, status: { $ne: "exited" } });
  if (people <= 1) return <DayOne ctx={ctx} />;
  return ctx.role === "owner" ? <OwnerDashboard ctx={ctx} /> : <HrDashboard ctx={ctx} />;
}
