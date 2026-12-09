import "server-only";
import type { Types } from "mongoose";
import { Application, Employee, LeaveRequest } from "@workforce/db";
import { employerCost, monthEnds, monthShort, runCosts } from "./metrics";

export const GROUPS: Array<{ name: string; color: string; types: string[] }> = [
  { name: "Full-time", color: "#1f7a70", types: ["full_time"] },
  { name: "Interns, NYSC, apprentices", color: "#e9b949", types: ["intern", "nysc", "apprentice"] },
  { name: "Contract, casual, other", color: "#23365e", types: ["contract", "part_time", "casual", "consultant"] },
];

/** Workforce numbers over the last `months` months (I6). Leavers are people marked exited; their end date is when they left. */
export async function workforce(cid: Types.ObjectId, months: number) {
  const ends = monthEnds(months);
  const from = new Date(ends[0]!.getFullYear(), ends[0]!.getMonth(), 1);
  const [people, leave, hires, costs] = await Promise.all([
    Employee.find({ companyId: cid }).select("staffType status startDate endDate department").lean(),
    LeaveRequest.find({ companyId: cid, status: "approved", start: { $gte: from } }).select("days").lean(),
    Application.countDocuments({ companyId: cid, stage: "hired", updatedAt: { $gte: from } }),
    runCosts(cid, 1),
  ]);
  const onBooks = (p: (typeof people)[number], at: Date) => (!p.startDate || new Date(p.startDate) <= at) && (p.status !== "exited" || (p.endDate && new Date(p.endDate) > at));
  const series = ends.map((at) => ({ label: monthShort(at), values: GROUPS.map((g) => people.filter((p) => g.types.includes(p.staffType ?? "full_time") && onBooks(p, at)).length) }));
  const now = people.filter((p) => p.status !== "exited");
  const startCount = people.filter((p) => onBooks(p, from)).length;
  const leavers = people.filter((p) => p.status === "exited" && p.endDate && new Date(p.endDate) >= from && !["intern", "nysc", "apprentice"].includes(p.staffType ?? ""));
  const avg = (startCount + now.length) / 2 || 1;
  const ft = now.filter((p) => p.staffType === "full_time" && p.startDate);
  const tenure = ft.length ? ft.reduce((s, p) => s + (Date.now() - +new Date(p.startDate!)) / (365.25 * 864e5), 0) / ft.length : 0;
  const leaveDays = leave.reduce((s, l) => s + (l.days ?? 0), 0);
  const dept = new Map<string, number>();
  const last = costs.at(-1);
  if (last) {
    const by = new Map(people.map((p) => [String(p._id), p.department || "Other"]));
    for (const s of last.slips) dept.set(by.get(String(s.employeeId)) ?? "Other", (dept.get(by.get(String(s.employeeId)) ?? "Other") ?? 0) + employerCost(s));
  }
  return {
    series, headcount: now.length, change: now.length - startCount, leavers: leavers.length, turnover: (leavers.length / avg) * 100, tenure,
    leaveDays, leavePer: now.length ? leaveDays / now.length : 0, hires,
    costPeriod: last?.run.period, costs: [...dept].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value: Math.round(value) })),
    byDept: Object.entries(now.reduce<Record<string, number>>((m, p) => ((m[p.department || "Other"] = (m[p.department || "Other"] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })),
  };
}
