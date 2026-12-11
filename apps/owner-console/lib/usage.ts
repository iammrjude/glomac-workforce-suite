import "server-only";
import { Application, Attendance, Course, LeaveRequest, Logbook, Payslip, Project, Review, SignInEvent } from "@workforce/db";
import { activeUsers, useLevel } from "./company";
import { clientRows, DAY, nowMs, type ClientRow } from "./data";

export type UsageRow = ClientRow & { users: number; signIns: number; share: number; level: "Daily" | "Weekly" | "Rarely"; levelTone: string };

/** Feature → the records that show a company used it. */
type Distinct = { distinct: (field: string, filter: Record<string, unknown>) => PromiseLike<unknown[]> };
const m = (x: unknown) => x as Distinct;
const FEATURE_MODELS: Array<[string, Distinct]> = [
  ["Leave", m(LeaveRequest)], ["Payslips", m(Payslip)], ["Clock-in", m(Attendance)], ["Reviews", m(Review)],
  ["Recruitment", m(Application)], ["Training", m(Course)], ["Logbooks", m(Logbook)], ["Projects", m(Project)],
];

/** Everything the Usage page and its CSV need, for the last 30 days. */
export async function usageData() {
  const now = nowMs();
  const rows = await clientRows();
  const ids = rows.map((r) => r.doc._id);
  const since30 = new Date(now - 30 * DAY);
  const d = new Date(now);
  const monthStart = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const prevStart = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
  const prevSameDay = new Date(prevStart.getTime() + (now - monthStart.getTime()));
  const [active, thisMonth, lastMonthSoFar, devices, used] = await Promise.all([
    activeUsers(ids, 30),
    SignInEvent.countDocuments({ companyId: { $in: ids }, at: { $gte: monthStart } }),
    SignInEvent.countDocuments({ companyId: { $in: ids }, at: { $gte: prevStart, $lt: new Date(Math.min(prevSameDay.getTime(), monthStart.getTime())) } }),
    SignInEvent.aggregate<{ _id: string; n: number }>([{ $match: { companyId: { $in: ids }, at: { $gte: since30 } } }, { $group: { _id: "$device", n: { $sum: 1 } } }]),
    Promise.all(FEATURE_MODELS.map(async ([label, model]) => [label, (await model.distinct("companyId", { companyId: { $in: ids }, createdAt: { $gte: since30 } })).length] as const)),
  ]);
  const usage: UsageRow[] = rows.map((r) => {
    const a = active.get(r.id) ?? { users: 0, signIns: 0 };
    const [level, levelTone] = useLevel(a.users, a.signIns, r.people);
    return { ...r, users: a.users, signIns: a.signIns, share: r.people ? Math.min(100, (a.users / r.people) * 100) : 0, level, levelTone };
  }).sort((a, b) => b.people - a.people);
  const people = rows.reduce((s, r) => s + r.people, 0);
  const users = usage.reduce((s, r) => s + r.users, 0);
  const totalDev = devices.reduce((s, x) => s + x.n, 0);
  const phone = devices.find((x) => x._id === "phone")?.n ?? 0;
  return {
    usage, people, users,
    signIns: thisMonth, change: lastMonthSoFar ? Math.round(((thisMonth - lastMonthSoFar) / lastMonthSoFar) * 100) : null,
    prevMonth: prevStart, phoneShare: totalDev ? Math.round((phone / totalDev) * 100) : 0,
    /** Fewer than half their people signed in during the last 30 days. */
    atRisk: usage.filter((r) => r.people > 0 && r.share < 50),
    features: used.map(([label, n]) => ({ label, value: rows.length ? (n / rows.length) * 100 : 0 })).sort((a, b) => b.value - a.value),
  };
}
