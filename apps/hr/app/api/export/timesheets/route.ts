import { Employee, Timesheet } from "@workforce/db";
import { csv, exportScope } from "../csv";

/** G3 export: one row per person for a week. */
export async function GET(req: Request) {
  const sc = await exportScope();
  if (!sc) return new Response("Not allowed", { status: 403 });
  const w = new URL(req.url).searchParams.get("w") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w)) return new Response("Choose a week", { status: 400 });
  const sheets = await Timesheet.find({ companyId: sc.cid, weekStart: w, ...(sc.ids ? { employeeId: { $in: sc.ids } } : {}) }).lean();
  const names = new Map((await Employee.find({ _id: { $in: sheets.map((s) => s.employeeId) } }).select("name staffNo").lean()).map((p) => [String(p._id), p]));
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return csv(`timesheets-${w}`, ["Staff ID", "Name", ...days, "Total", "Overtime", "Status"], sheets.map((s) => {
    const p = names.get(String(s.employeeId));
    return [p?.staffNo, p?.name, ...days.map((d) => s.entries.find((e) => e.day === d)?.hours ?? ""), s.totalHours, Math.max(0, (s.totalHours ?? 0) - 40), s.status];
  }));
}
