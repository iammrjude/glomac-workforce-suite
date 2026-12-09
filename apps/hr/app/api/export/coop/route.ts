import { Company, CoopMember, Employee } from "@workforce/db";
import { saved } from "@/app/(app)/coop/rules";
import { csv, exportScope } from "../csv";

/** Cooperative members and their deductions, for the cooperative's own records. */
export async function GET() {
  const s = await exportScope();
  if (!s || s.ids) return new Response("Not allowed", { status: 403 });
  const co = await Company.findById(s.cid).select("isGlomac").lean();
  if (!co?.isGlomac) return new Response("Not allowed", { status: 403 });
  const members = await CoopMember.find({ companyId: s.cid, status: { $ne: "left" } }).lean();
  const people = new Map((await Employee.find({ _id: { $in: members.map((m) => m.employeeId) } }).select("name staffNo department monthlyGross").lean()).map((p) => [String(p._id), p]));
  return csv("cooperative-members", ["Staff no", "Name", "Department", "Rate %", "Monthly deduction", "Joined", "Months saved", "Total saved"], members.map((m) => {
    const p = people.get(String(m.employeeId));
    return [p?.staffNo, p?.name, p?.department, m.percent, Math.round((p?.monthlyGross ?? 0) * m.percent / 100), m.joinedAt, m.contributions?.length ?? 0, saved(m)];
  }));
}
