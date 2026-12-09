import "server-only";
import type { Types } from "mongoose";
import { Employee, isValidId, oid, STAFF_TYPE_LABEL, type EmployeeDoc, type StaffType } from "@workforce/db";
import type { Ctx } from "./session";

export type Person = Pick<EmployeeDoc, "_id" | "name" | "jobTitle" | "department" | "staffType" | "staffNo" | "status" | "managerId" | "location">;

/** id → person, for showing names in tables. */
export async function peopleMap(companyId: Types.ObjectId): Promise<Map<string, Person>> {
  const list = await Employee.find({ companyId }).select("name jobTitle department staffType staffNo status managerId location").lean<Person[]>();
  return new Map(list.map((p) => [String(p._id), p]));
}

/** Staff a user may see: everyone for HR, owner and auditor; their team and mentees for managers; only themselves for staff. */
export function visibleEmployeeFilter(ctx: Ctx): Record<string, unknown> {
  const base = { companyId: ctx.company._id };
  if (ctx.role === "owner" || ctx.role === "hr" || ctx.role === "auditor") return base;
  if (ctx.role === "manager" && ctx.employee) return { ...base, $or: [{ managerId: ctx.employee._id }, { mentorId: ctx.employee._id }, { _id: ctx.employee._id }] };
  return { ...base, _id: ctx.employee?._id ?? null };
}

/** null means "everyone". */
export async function teamIds(ctx: Ctx): Promise<Types.ObjectId[] | null> {
  if (ctx.role === "owner" || ctx.role === "hr" || ctx.role === "auditor") return null;
  const list = await Employee.find(visibleEmployeeFilter(ctx)).select("_id").lean();
  return list.map((e) => e._id);
}

export function idOrNull(id: string): Types.ObjectId | null {
  return isValidId(id) ? oid(id) : null;
}

export const staffLabel = (t?: string | null) => STAFF_TYPE_LABEL[(t ?? "full_time") as StaffType] ?? t ?? "";

/** Badge colour per staff type, as in the design system. */
export const STAFF_TONE: Record<string, string> = {
  full_time: "navy", contract: "plum", part_time: "sand", casual: "gray", intern: "teal", nysc: "green", apprentice: "gold", consultant: "sky",
};

export const STATUS: Record<string, [string, string]> = {
  active: ["Active", "teal"], on_leave: ["On leave", "gold"], probation: ["Probation", "navy"], exited: ["Left", "gray"],
  pending: ["Pending", "gold"], approved: ["Approved", "teal"], rejected: ["Declined", "coral"], cancelled: ["Cancelled", "gray"],
  submitted: ["Submitted", "gold"], draft: ["Draft", "gray"], open: ["Open", "teal"], closed: ["Closed", "gray"], paused: ["Paused", "gold"],
  paid: ["Paid", "teal"], due: ["Due", "gold"], overdue: ["Overdue", "coral"], planned: ["Planned", "gray"], done: ["Done", "teal"],
  not_started: ["Not started", "gray"], on_track: ["On track", "teal"], at_risk: ["At risk", "coral"], finishing: ["Finishing", "gold"],
  sent: ["Sent", "navy"], accepted: ["Accepted", "teal"], declined: ["Declined", "coral"], invited: ["Invited", "gold"], disabled: ["Disabled", "gray"],
  planning: ["Planning", "gray"], on_hold: ["On hold", "gold"],
};
export const statusOf = (s?: string | null): [string, string] => STATUS[s ?? ""] ?? [s ? s.replace(/_/g, " ") : "—", "gray"];

export const PAYROLL_STEP: Record<string, [string, string]> = {
  draft: ["Being prepared", "gray"], hr_checked: ["Awaiting Finance", "gold"], finance_checked: ["Awaiting owner", "gold"],
  owner_approved: ["Approved · ready to pay", "navy"], paid: ["Paid", "teal"],
};

export const STAGE_LABEL: Record<string, string> = {
  applied: "Applied", screening: "Screening", interview: "Interview", offer: "Offer", hired: "Hired", rejected: "Not this time",
  chat: "Chat", shortlisted: "Shortlisted", accepted: "Accepted", confirmed: "School confirmed",
};
export const STAGE_TONE: Record<string, string> = {
  applied: "gray", screening: "navy", interview: "sky", offer: "gold", hired: "green", rejected: "coral", chat: "navy", shortlisted: "teal", accepted: "green", confirmed: "green",
};

/** Read one value from Next's searchParams. */
export function sp(v: string | string[] | undefined): string {
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] ?? "" : "";
}

/** Programme week number (1-based) for a start date. */
export function weekOf(start: Date | string | undefined | null, now = new Date()): number {
  if (!start) return 0;
  return Math.max(0, Math.floor((now.getTime() - new Date(start).getTime()) / (7 * 864e5)) + 1);
}

/** Today's date in Lagos as YYYY-MM-DD. */
export function lagosDay(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(d);
}

export function greeting(d = new Date()): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "numeric", hourCycle: "h23" }).format(d));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function firstName(name: string): string {
  return name.split(/\s+/)[0] ?? name;
}

export const naira = (n: number | null | undefined) => `₦${Math.round(n ?? 0).toLocaleString("en-NG")}`;
export function nairaShort(n: number | null | undefined): string {
  const v = n ?? 0;
  if (Math.abs(v) >= 1e6) return `₦${(v / 1e6).toFixed(2).replace(/\.?0+$/, "")}m`;
  if (Math.abs(v) >= 1e3) return `₦${Math.round(v / 1e3)}k`;
  return `₦${Math.round(v)}`;
}

/** Current time in milliseconds (a named helper keeps server components free of bare Date.now() calls). */
export function nowMs(): number {
  return new Date().getTime();
}

/** Staff number prefix: whatever the company already uses (e.g. ACM), else its initials. */
export async function staffPrefix(companyId: Types.ObjectId, initials?: string | null): Promise<string> {
  const one = await Employee.findOne({ companyId, staffNo: /^[A-Z]{2,5}-\d+$/ }).select("staffNo").lean();
  return one?.staffNo?.split("-")[0] ?? (initials ?? "CO").slice(0, 3).toUpperCase();
}
