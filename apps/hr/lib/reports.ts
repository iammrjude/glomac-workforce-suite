import "server-only";
import type { Types } from "mongoose";
import { Application, Attendance, Course, Employee, Job, LeaveRequest, PayrollRun, Payslip } from "@workforce/db";
import { staffLabel } from "./data";

type Row = Record<string, unknown>;
export type Col = { key: string; label: string; money?: boolean; date?: boolean };
export type Filters = { dept?: string; type?: string; status?: string; from?: string; to?: string };
export type Dataset = { key: string; label: string; cols: Col[]; def: string[]; sensitive?: string[]; rows: (cid: Types.ObjectId, f: Filters) => Promise<Row[]> };

const day = (d?: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");
const inRange = (f: Filters) => {
  const r: Record<string, Date> = {};
  if (f.from) r.$gte = new Date(f.from);
  if (f.to) r.$lte = new Date(`${f.to}T23:59:59Z`);
  return Object.keys(r).length ? r : undefined;
};

async function staff(cid: Types.ObjectId, f: Filters) {
  const q: Record<string, unknown> = { companyId: cid };
  if (f.dept) q.department = f.dept;
  if (f.type) q.staffType = f.type;
  if (f.status === "all") { /* everyone */ } else if (f.status === "exited") q.status = "exited"; else q.status = { $ne: "exited" };
  return Employee.find(q).sort({ name: 1 }).lean();
}
async function names(cid: Types.ObjectId) {
  return new Map((await Employee.find({ companyId: cid }).select("name department staffType staffNo").lean()).map((e) => [String(e._id), e]));
}
/** Keep rows whose person matches the department / staff type filters. */
const personFilter = (f: Filters, p?: { department?: string | null; staffType?: string | null }) => (!f.dept || p?.department === f.dept) && (!f.type || p?.staffType === f.type);

export const DATASETS: Dataset[] = [
  {
    key: "employees", label: "Employees",
    cols: [{ key: "name", label: "Name" }, { key: "staffNo", label: "Staff ID" }, { key: "department", label: "Department" }, { key: "type", label: "Staff type" }, { key: "jobTitle", label: "Job title" }, { key: "manager", label: "Manager" }, { key: "start", label: "Start date", date: true }, { key: "status", label: "Status" }, { key: "location", label: "Location" }, { key: "email", label: "Email" }, { key: "phone", label: "Phone" }, { key: "gross", label: "Monthly gross", money: true }],
    def: ["name", "staffNo", "department", "type", "manager", "start"], sensitive: ["gross"],
    rows: async (cid, f) => {
      const list = await staff(cid, f);
      const by = new Map(list.map((e) => [String(e._id), e.name]));
      const extra = await names(cid);
      return list.map((e) => ({ name: e.name, staffNo: e.staffNo, department: e.department, type: staffLabel(e.staffType), jobTitle: e.jobTitle, manager: e.managerId ? (by.get(String(e.managerId)) ?? extra.get(String(e.managerId))?.name ?? "") : "", start: day(e.startDate), status: e.status, location: e.location, email: e.email, phone: e.phone, gross: e.monthlyGross }));
    },
  },
  {
    key: "leave", label: "Leave",
    cols: [{ key: "name", label: "Name" }, { key: "department", label: "Department" }, { key: "type", label: "Leave type" }, { key: "start", label: "From", date: true }, { key: "end", label: "To", date: true }, { key: "days", label: "Days" }, { key: "status", label: "Status" }, { key: "decidedBy", label: "Decided by" }],
    def: ["name", "department", "type", "start", "end", "days", "status"],
    rows: async (cid, f) => {
      const p = await names(cid);
      const q: Record<string, unknown> = { companyId: cid };
      const r = inRange(f); if (r) q.start = r;
      return (await LeaveRequest.find(q).sort({ start: -1 }).limit(5000).lean()).filter((l) => personFilter(f, p.get(String(l.employeeId)))).map((l) => ({ name: p.get(String(l.employeeId))?.name ?? "Former staff", department: p.get(String(l.employeeId))?.department, type: l.type, start: day(l.start), end: day(l.end), days: l.days, status: l.status, decidedBy: l.decidedBy ?? "" }));
    },
  },
  {
    key: "attendance", label: "Attendance",
    cols: [{ key: "name", label: "Name" }, { key: "department", label: "Department" }, { key: "date", label: "Date" }, { key: "in", label: "Clock in" }, { key: "out", label: "Clock out" }, { key: "hours", label: "Hours" }, { key: "late", label: "Late" }, { key: "method", label: "Method" }],
    def: ["name", "department", "date", "in", "out", "hours", "late"],
    rows: async (cid, f) => {
      const p = await names(cid);
      const q: Record<string, unknown> = { companyId: cid };
      if (f.from || f.to) q.date = { ...(f.from ? { $gte: f.from } : {}), ...(f.to ? { $lte: f.to } : {}) };
      const t = (d?: Date | null) => (d ? new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }) : "");
      return (await Attendance.find(q).sort({ date: -1 }).limit(10000).lean()).filter((a) => personFilter(f, p.get(String(a.employeeId)))).map((a) => ({ name: p.get(String(a.employeeId))?.name ?? "Former staff", department: p.get(String(a.employeeId))?.department, date: a.date, in: t(a.clockIn), out: t(a.clockOut), hours: a.clockIn && a.clockOut ? Math.round(((+a.clockOut - +a.clockIn) / 36e5) * 10) / 10 : "", late: a.late ? "Yes" : "No", method: a.method }));
    },
  },
  {
    key: "payroll", label: "Payroll",
    cols: [{ key: "period", label: "Month" }, { key: "name", label: "Name" }, { key: "staffNo", label: "Staff ID" }, { key: "department", label: "Department" }, { key: "gross", label: "Gross", money: true }, { key: "paye", label: "PAYE", money: true }, { key: "pension", label: "Pension", money: true }, { key: "nhf", label: "NHF", money: true }, { key: "net", label: "Net pay", money: true }],
    def: ["period", "name", "department", "gross", "paye", "pension", "net"], sensitive: ["gross", "paye", "pension", "nhf", "net"],
    rows: async (cid, f) => {
      const p = await names(cid);
      const runs = await PayrollRun.find({ companyId: cid, ...(f.from || f.to ? { period: { ...(f.from ? { $gte: f.from.slice(0, 7) } : {}), ...(f.to ? { $lte: f.to.slice(0, 7) } : {}) } } : {}) }).sort({ period: -1 }).limit(f.from || f.to ? 24 : 1).select("_id").lean();
      return (await Payslip.find({ runId: { $in: runs.map((r) => r._id) } }).sort({ period: -1 }).lean()).filter((s) => personFilter(f, p.get(String(s.employeeId)))).map((s) => ({ period: s.period, name: p.get(String(s.employeeId))?.name ?? "Former staff", staffNo: p.get(String(s.employeeId))?.staffNo, department: p.get(String(s.employeeId))?.department, gross: s.gross, paye: s.paye, pension: s.pension, nhf: s.nhf, net: s.net }));
    },
  },
  {
    key: "recruitment", label: "Recruitment",
    cols: [{ key: "name", label: "Candidate" }, { key: "job", label: "Role" }, { key: "stage", label: "Stage" }, { key: "source", label: "Source" }, { key: "applied", label: "Applied", date: true }, { key: "email", label: "Email" }],
    def: ["name", "job", "stage", "source", "applied"],
    rows: async (cid, f) => {
      const jobs = new Map((await Job.find({ companyId: cid }).select("title department").lean()).map((j) => [String(j._id), j]));
      const q: Record<string, unknown> = { companyId: cid, isInternship: { $ne: true } };
      const r = inRange(f); if (r) q.createdAt = r;
      return (await Application.find(q).sort({ createdAt: -1 }).limit(5000).lean()).filter((a) => !f.dept || jobs.get(String(a.jobId))?.department === f.dept).map((a) => ({ name: a.name, job: jobs.get(String(a.jobId))?.title ?? "", stage: a.stage, source: a.source, applied: day(a.createdAt as Date), email: a.email }));
    },
  },
  {
    key: "training", label: "Training",
    cols: [{ key: "course", label: "Course" }, { key: "name", label: "Name" }, { key: "department", label: "Department" }, { key: "status", label: "Status" }, { key: "completed", label: "Completed", date: true }, { key: "mandatory", label: "Mandatory" }, { key: "hours", label: "Hours" }],
    def: ["course", "name", "department", "status", "completed"],
    rows: async (cid, f) => {
      const p = await names(cid);
      return (await Course.find({ companyId: cid }).lean()).flatMap((c) => c.enrolled.filter((e) => personFilter(f, p.get(String(e.employeeId)))).map((e) => ({ course: c.title, name: p.get(String(e.employeeId))?.name ?? "Former staff", department: p.get(String(e.employeeId))?.department, status: e.status, completed: day(e.completedAt), mandatory: c.mandatory ? "Yes" : "No", hours: c.hours })));
    },
  },
  {
    key: "programmes", label: "Programmes",
    cols: [{ key: "name", label: "Name" }, { key: "type", label: "Type" }, { key: "department", label: "Department" }, { key: "school", label: "School" }, { key: "course", label: "Course" }, { key: "start", label: "Start", date: true }, { key: "end", label: "End", date: true }, { key: "stipend", label: "Stipend", money: true }, { key: "status", label: "Status" }],
    def: ["name", "type", "department", "school", "start", "end"], sensitive: ["stipend"],
    rows: async (cid, f) => (await staff(cid, { ...f, type: undefined })).filter((e) => ["intern", "nysc", "apprentice"].includes(e.staffType ?? "") && (!f.type || e.staffType === f.type)).map((e) => ({ name: e.name, type: staffLabel(e.staffType), department: e.department, school: e.school, course: e.course, start: day(e.startDate), end: day(e.endDate), stipend: e.stipend, status: e.completedAt ? "Completed" : e.status })),
  },
];

export const dataset = (k?: string) => DATASETS.find((d) => d.key === k) ?? DATASETS[0]!;

/** Read report settings from a query string. Managers never get pay columns. */
export function readQuery(q: URLSearchParams | Record<string, string | string[] | undefined>, role: string) {
  const get = (k: string) => (q instanceof URLSearchParams ? q.getAll(k) : ([] as string[]).concat(q[k] ?? []));
  const ds = dataset(get("ds")[0]);
  const allowed = ds.cols.filter((c) => role !== "manager" || !ds.sensitive?.includes(c.key));
  const picked = get("c").filter((c) => allowed.some((a) => a.key === c));
  const cols = (picked.length ? picked : ds.def.filter((c) => allowed.some((a) => a.key === c))).map((k) => ds.cols.find((c) => c.key === k)!);
  const f: Filters = { dept: get("dept")[0] || undefined, type: get("type")[0] || undefined, status: get("status")[0] || undefined, from: /^\d{4}-\d{2}-\d{2}$/.test(get("from")[0] ?? "") ? get("from")[0] : undefined, to: /^\d{4}-\d{2}-\d{2}$/.test(get("to")[0] ?? "") ? get("to")[0] : undefined };
  return { ds, cols, allowed, f };
}
