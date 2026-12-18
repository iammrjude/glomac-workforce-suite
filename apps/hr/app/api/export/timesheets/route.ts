// apps/hr/app/api/export/timesheets/route.ts
import { Company, Employee, overtime, rulesOf, Timesheet, WEEK_DAYS } from "@workforce/db";
import { csv, exportScope } from "../csv";

const STATUS: Record<string, string> = { draft: "In progress", submitted: "Waiting", approved: "Approved", rejected: "Sent back" };

/** G3 export: one row per person for a week. */
export async function GET(req: Request) {
  const sc = await exportScope();
  if (!sc) return new Response("Not allowed", { status: 403 });
  const w = new URL(req.url).searchParams.get("w") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w)) return new Response("Choose a week", { status: 400 });
  const sheets = await Timesheet.find({ companyId: sc.cid, weekStart: w, ...(sc.ids ? { employeeId: { $in: sc.ids } } : {}) }).lean();
  const after = rulesOf(await Company.findById(sc.cid).select("rules").lean()).overtimeAfterHours;
  const names = new Map((await Employee.find({ _id: { $in: sheets.map((s) => s.employeeId) } }).select("name staffNo").lean()).map((p) => [String(p._id), p]));
  return csv(`timesheets-${w}`, ["Staff ID", "Name", ...WEEK_DAYS, "Total", "Overtime", "Status"], sheets.map((s) => {
    const p = names.get(String(s.employeeId));
    const cell = (d: string) => { const e = s.entries.find((x) => x.day === d); return !e ? "" : e.noClockOut ? "No clock-out" : e.note === "Clocked in" ? "Clocked in" : e.hours; };
    return [p?.staffNo, p?.name, ...WEEK_DAYS.map(cell), s.totalHours, overtime(s.totalHours ?? 0, after), STATUS[s.status] ?? s.status];
  }));
}
