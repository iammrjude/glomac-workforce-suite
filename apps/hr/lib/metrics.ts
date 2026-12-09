import "server-only";
import type { Types } from "mongoose";
import { Employee, Payslip, Plan, PayrollRun } from "@workforce/db";

export const HALF_SEAT = ["intern", "nysc", "apprentice", "casual"];

/** Seats used: interns, NYSC members, apprentices and casual workers count as half a seat. */
export async function seatUsage(companyId: Types.ObjectId, planKey: string) {
  const [people, plan] = await Promise.all([
    Employee.find({ companyId, status: { $ne: "exited" } }).select("staffType").lean(),
    Plan.findOne({ key: planKey }).lean(),
  ]);
  const seats = people.reduce((s, p) => s + (HALF_SEAT.includes(p.staffType ?? "") ? 0.5 : 1), 0);
  return { seats, max: plan?.maxPeople ?? 10, plan };
}

/** What a month's pay costs the company: gross, plus employer pension (10%), NSITF (1%) and ITF (1%). */
export function employerCost(slip: { gross?: number | null; pension?: number | null }): number {
  const gross = slip.gross ?? 0;
  const employerPension = slip.pension ? (slip.pension / 0.08) * 0.1 : 0;
  return gross + employerPension + gross * 0.02;
}

export async function runCosts(companyId: Types.ObjectId, limit = 6) {
  const runs = await PayrollRun.find({ companyId }).sort({ period: -1 }).limit(limit).lean();
  const slips = await Payslip.find({ runId: { $in: runs.map((r) => r._id) } }).select("runId gross pension employeeId").lean();
  return runs.reverse().map((r) => {
    const mine = slips.filter((s) => String(s.runId) === String(r._id));
    return { run: r, cost: mine.reduce((t, s) => t + employerCost(s), 0), slips: mine };
  });
}

export function monthEnds(n: number, now = new Date()): Date[] {
  return Array.from({ length: n }, (_, i) => new Date(now.getFullYear(), now.getMonth() - (n - 1 - i) + 1, 0, 23, 59, 59));
}

export const monthShort = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", timeZone: "Africa/Lagos" });
