import { Attendance, Employee } from "@workforce/db";
import { csv, exportScope } from "../csv";

/** G4 export: every clock-in this month. */
export async function GET(req: Request) {
  const sc = await exportScope();
  if (!sc) return new Response("Not allowed", { status: 403 });
  const loc = new URL(req.url).searchParams.get("loc") ?? "";
  const now = new Date();
  const from = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const people = await Employee.find({ companyId: sc.cid, ...(sc.ids ? { _id: { $in: sc.ids } } : {}), ...(loc ? { location: loc } : {}) }).select("name staffNo location").lean();
  const by = new Map(people.map((p) => [String(p._id), p]));
  const rows = await Attendance.find({ companyId: sc.cid, employeeId: { $in: people.map((p) => p._id) }, date: { $gte: from } }).sort({ date: 1 }).lean();
  const t = (d?: Date | null) => (d ? new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }) : "");
  return csv("attendance", ["Date", "Staff ID", "Name", "Location", "Clock in", "Clock out", "Method", "Late"], rows.map((a) => {
    const p = by.get(String(a.employeeId));
    return [a.date, p?.staffNo, p?.name, p?.location, t(a.clockIn), t(a.clockOut), a.method, a.late ? "Yes" : "No"];
  }));
}
