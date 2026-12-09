import { Cohort, Employee } from "@workforce/db";
import { csv, exportScope } from "../csv";

/** K9 export: every intern, trainee and NYSC member with their programme status. */
export async function GET() {
  const sc = await exportScope();
  if (!sc || sc.ids) return new Response("Not allowed", { status: 403 });
  const list = await Employee.find({ companyId: sc.cid, staffType: { $in: ["intern", "nysc", "apprentice"] } }).sort({ name: 1 }).lean();
  const cohorts = new Map((await Cohort.find({ _id: { $in: list.map((l) => l.cohortId) } }).lean()).map((c) => [String(c._id), c.name]));
  return csv("interns", ["Staff ID", "Name", "Type", "Cohort", "School", "Course", "Department", "Start", "End", "Final rating", "Completed", "Status"], list.map((e) => [e.staffNo, e.name, e.staffType, cohorts.get(String(e.cohortId)) ?? "", e.school, e.course, e.department, e.startDate, e.endDate, e.evaluation?.overall ?? "", e.completedAt ?? "", e.status]));
}
