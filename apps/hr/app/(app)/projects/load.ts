import "server-only";
import { Employee, Project } from "@workforce/db";
import type { Ctx } from "@/lib/session";

export const PSTATUS: Record<string, [string, string]> = { planning: ["Planned", "navy"], active: ["Active", "teal"], on_hold: ["On hold", "gold"], done: ["Completed", "gray"] };

/** Projects the person can see: HR/owner/auditor see all; managers and staff see those they or their team are on. */
export async function visibleProjects(ctx: Ctx) {
  const all = await Project.find({ companyId: ctx.company._id }).sort({ status: 1, end: 1 }).lean();
  if (["owner", "hr", "auditor"].includes(ctx.role)) return all;
  const me = ctx.employee?._id;
  if (!me) return [];
  const team = ctx.role === "manager" ? (await Employee.find({ companyId: ctx.company._id, managerId: me }).select("_id").lean()).map((e) => String(e._id)) : [];
  const ids = new Set([String(me), ...team]);
  return all.filter((p) => String(p.ownerId) === String(me) || p.members.some((m) => ids.has(String(m.employeeId))));
}

/** Share of each person's time booked on live projects. */
export function loads(projects: Array<{ status?: string | null; members: Array<{ employeeId?: unknown; percent?: number | null }> }>) {
  const by = new Map<string, number>();
  for (const p of projects) if (p.status === "active" || p.status === "planning") for (const m of p.members) by.set(String(m.employeeId), (by.get(String(m.employeeId)) ?? 0) + (m.percent ?? 0));
  return by;
}
