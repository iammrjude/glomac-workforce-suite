import "server-only";
import type { Types } from "mongoose";
import { Invoice, SignInEvent, type CompanyDoc } from "@workforce/db";
import { DAY, nowMs } from "./data";

/** Features the console can switch on for a client, and where each is stored. */
export const FEATURES: Array<{ key: string; label: string; module?: string; addOn?: string; always?: boolean }> = [
  { key: "core", label: "Core HR, leave, approvals", always: true },
  { key: "payroll", label: "Payroll and statutory filings", module: "payroll" },
  { key: "recruitment", label: "Recruitment and careers page", module: "hiring" },
  { key: "learning", label: "Learning library", addOn: "learning" },
  { key: "alerts", label: "WhatsApp and SMS alerts", addOn: "alerts" },
  { key: "sso", label: "Single sign-on", addOn: "sso" },
];
export const featureOn = (c: Pick<CompanyDoc, "modules" | "addOns">, f: (typeof FEATURES)[number]) =>
  f.always || (f.module ? (c.modules ?? []).includes(f.module) : (c.addOns ?? []).includes(f.addOn!));

/** People who signed in during the last 30 days, per company. */
export async function activeUsers(companyIds: Types.ObjectId[], days = 30) {
  const since = new Date(nowMs() - days * DAY);
  const rows = await SignInEvent.aggregate<{ _id: Types.ObjectId; users: number; signIns: number }>([
    { $match: { companyId: { $in: companyIds }, at: { $gte: since } } },
    { $group: { _id: { c: "$companyId", e: { $ifNull: ["$employeeId", "$userId"] } }, n: { $sum: 1 } } },
    { $group: { _id: "$_id.c", users: { $sum: 1 }, signIns: { $sum: "$n" } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { users: r.users, signIns: r.signIns }]));
}

/** How often a company's active people sign in: Daily, Weekly or Rarely. */
export function useLevel(users: number, signIns: number, people: number): ["Daily" | "Weekly" | "Rarely", string] {
  const per = users ? signIns / users : 0;
  if (people && users / people < 0.3) return ["Rarely", "coral"];
  if (per >= 6) return ["Daily", "teal"];
  if (per >= 2) return ["Weekly", "gold"];
  return ["Rarely", "coral"];
}

/**
 * A 0–100 health score: how many people use it (50), whether invoices are paid on time (35)
 * and whether payroll ran last month (15).
 */
export async function health(c: CompanyDoc, people: number, users: number, payrollRan: boolean) {
  const inv = await Invoice.find({ companyId: c._id, void: { $ne: true } }).sort({ issuedAt: -1 }).limit(12).select("status dueAt paidAt").lean();
  const now = nowMs();
  const late = inv.filter((i) => (i.status !== "paid" && i.dueAt && new Date(i.dueAt).getTime() < now) || (i.paidAt && i.dueAt && new Date(i.paidAt).getTime() - new Date(i.dueAt).getTime() > 7 * DAY)).length;
  const use = people ? Math.min(1, users / people) : 0;
  const pay = inv.length ? 1 - late / inv.length : 1;
  const score = Math.round(use * 50 + pay * 35 + (payrollRan ? 15 : 0));
  const words = [use >= 0.7 ? "Daily use" : use >= 0.3 ? "Some use" : "Low use", late ? `${late} late invoice${late === 1 ? "" : "s"}` : payrollRan ? "payroll run on time" : "no payroll last month"];
  return { score, text: words.join(", ").replace(/^./, (x) => x.toUpperCase()) };
}
