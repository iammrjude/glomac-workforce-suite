import { Employee, STAFF_TYPE_LABEL, type StaffType } from "@workforce/db";
import { getSession } from "@/lib/session";
import { connect } from "@workforce/db";

const csv = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  // Stop spreadsheet formulas sneaking in through names or notes (=, +, -, @ at the start), but keep negative numbers
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Download everyone as a spreadsheet (CSV opens in Excel). HR, owner and auditor only. */
export async function GET() {
  const s = await getSession();
  if (!s?.cid || !["owner", "hr", "auditor"].includes(s.role)) return new Response("Not allowed", { status: 403 });
  await connect();
  const people = await Employee.find({ companyId: s.cid }).sort({ name: 1 }).lean();
  const byId = new Map(people.map((p) => [String(p._id), p.name]));
  const head = ["Staff ID", "Name", "Email", "Phone", "Staff type", "Job title", "Department", "Location", "Manager", "Start date", "Status"];
  const rows = people.map((p) => [p.staffNo, p.name, p.email, p.phone, STAFF_TYPE_LABEL[p.staffType as StaffType] ?? p.staffType, p.jobTitle, p.department, p.location, p.managerId ? byId.get(String(p.managerId)) : "", p.startDate, p.status]);
  const body = "﻿" + [head, ...rows].map((r) => r.map(csv).join(",")).join("\r\n");
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="employees-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
