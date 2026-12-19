// packages/db/src/services.ts
import { Types } from "mongoose";
import { hashPassword, randomToken } from "./auth.ts";
import {
  type Role,
  AuditLog, Certificate, Company, CoopMember, Employee, Invoice, Notification, PAYROLL_STEPS, PayrollRun, Payslip, PlatformEvent, PlatformSettings, User,
} from "./models.ts";
import { calculatePay } from "./payroll.ts";

/** Interns, NYSC members, apprentices and casual workers count as half a seat; people who have left are free. */
export const HALF_SEAT = ["intern", "nysc", "apprentice", "casual"];
export async function seatsOf(companyId: Types.ObjectId | string) {
  const people = await Employee.find({ companyId, status: { $ne: "exited" } }).select("staffType").lean();
  return people.reduce((s, p) => s + (HALF_SEAT.includes(p.staffType ?? "") ? 0.5 : 1), 0);
}

export const oid = (id: string | Types.ObjectId) => (typeof id === "string" ? new Types.ObjectId(id) : id);
export const isValidId = (id: unknown): id is string => typeof id === "string" && Types.ObjectId.isValid(id) && id.length === 24;

export async function audit(companyId: string | Types.ObjectId | undefined, actor: string, action: string, target = "") {
  await AuditLog.create({ companyId: companyId ? oid(companyId) : undefined, actor, action, target });
}

export async function notify(companyId: string | Types.ObjectId, employeeId: string | Types.ObjectId | undefined | null, text: string, link = "") {
  if (!employeeId) return;
  await Notification.create({ companyId: oid(companyId), employeeId: oid(employeeId), text, link });
}

/** Weekdays between two dates, inclusive. */
export function workingDays(start: Date, end: Date): number {
  let n = 0;
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const last = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  while (d.getTime() <= last) {
    const w = d.getUTCDay();
    if (w !== 0 && w !== 6) n++;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return n;
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "company";
}

export function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "CO";
}

export async function nextStaffNo(companyId: Types.ObjectId, prefix: string): Promise<string> {
  const count = await Employee.countDocuments({ companyId });
  let n = count + 1;
  // Make sure the number is unique even if people were removed.
  while (await Employee.exists({ companyId, staffNo: `${prefix}-${String(n).padStart(4, "0")}` })) n++;
  return `${prefix}-${String(n).padStart(4, "0")}`;
}

/** Website sign-up: create the company, its owner account and the owner's staff record. */
export async function createCompanyWithOwner(input: {
  companyName: string; name: string; email: string; password?: string; phone?: string; size?: string; industry?: string; slug?: string;
  /** Set by the owner console, which records its own activity entry. */
  quiet?: boolean;
}) {
  const email = input.email.toLowerCase().trim();
  if (await User.exists({ email })) throw new Error("An account with this email already exists. Sign in instead.");
  const base = slugify(input.slug || input.companyName);
  let slug = base;
  let i = 1;
  while (await Company.exists({ slug })) slug = `${base}-${++i}`;
  const trialDays = (await platformSettings()).pricing?.trialDays ?? 14;
  const company = await Company.create({
    name: input.companyName.trim(), slug, initials: initialsOf(input.companyName), size: input.size ?? "", industry: input.industry ?? "",
    phone: input.phone ?? "", email, status: "trial", planKey: "free", trialEndsAt: new Date(Date.now() + trialDays * 864e5), setupStep: 1, customerSince: new Date(),
  });
  const prefix = company.initials.slice(0, 3).toUpperCase();
  const employee = await Employee.create({
    companyId: company._id, staffNo: `${prefix}-0001`, name: input.name.trim(), email, phone: input.phone ?? "",
    jobTitle: "Owner", department: "Management", staffType: "full_time", startDate: new Date(),
  });
  // Without a password the owner confirms their email first, then sets one on the invite page.
  const inviteToken = input.password ? undefined : randomToken();
  const user = await User.create({
    email, name: input.name.trim(), role: "owner", companyId: company._id, employeeId: employee._id,
    passwordHash: input.password ? await hashPassword(input.password) : "",
    status: input.password ? "active" : "invited", inviteToken,
  });
  await audit(company._id, input.name, "Created company account", company.name);
  if (!input.quiet) await platformEvent("trial", `${company.name} started a ${trialDays}-day trial`, company._id);
  return { company, user, employee, inviteToken };
}

/** Prepare (or re-prepare while still a draft) the payroll run for a month. */
export async function preparePayrollRun(companyId: Types.ObjectId, period: string, by: string) {
  const existing = await PayrollRun.findOne({ companyId, period });
  if (existing && existing.status !== "draft") throw new Error(`Payroll for ${period} has already moved past draft.`);
  const people = await Employee.find({ companyId, status: { $ne: "exited" }, monthlyGross: { $gt: 0 } }).lean();
  const coop = await CoopMember.find({ companyId, status: "active" }).lean();
  const coopBy = new Map(coop.map((c) => [String(c.employeeId), c.percent]));
  const run = existing ?? (await PayrollRun.create({ companyId, period, status: "draft", history: [{ step: "draft", by, at: new Date() }] }));
  await Payslip.deleteMany({ runId: run._id });
  let gross = 0, net = 0, paye = 0, pension = 0;
  const slips = people.map((p) => {
    const b = calculatePay(p.monthlyGross ?? 0, p.staffType ?? "full_time", { coopPercent: coopBy.get(String(p._id)) });
    gross += b.gross; net += b.net; paye += b.paye; pension += b.pension;
    return { companyId, runId: run._id, employeeId: p._id, period, ...b };
  });
  if (slips.length) await Payslip.insertMany(slips);
  const [y, m] = period.split("-").map(Number);
  run.set({ headcount: slips.length, gross, net, paye, pension, deductions: gross - net, payDate: new Date(Date.UTC(y!, m! - 1, 28)) });
  await run.save();
  await audit(companyId, by, "Prepared payroll", period);
  return run;
}

/** Move a payroll run to its next approval step. */
export async function advancePayrollRun(companyId: Types.ObjectId, runId: string, by: string, comment = "") {
  const run = await PayrollRun.findOne({ _id: oid(runId), companyId });
  if (!run) throw new Error("Payroll run not found.");
  const idx = PAYROLL_STEPS.indexOf(run.status as (typeof PAYROLL_STEPS)[number]);
  if (idx < 0 || idx >= PAYROLL_STEPS.length - 1) throw new Error("This payroll run is already paid.");
  const next = PAYROLL_STEPS[idx + 1]!;
  run.status = next;
  run.history.push({ step: comment ? `${next}: ${comment.slice(0, 200)}` : next, by, at: new Date() });
  await run.save();
  if (next === "paid") {
    await Payslip.updateMany({ runId: run._id }, { $set: { paidAt: new Date() } });
    const slips = await Payslip.find({ runId: run._id, coop: { $gt: 0 } }).lean();
    for (const s of slips) {
      await CoopMember.updateOne({ companyId, employeeId: s.employeeId }, { $push: { contributions: { period: run.period, amount: s.coop } } });
    }
    const all = await Payslip.find({ runId: run._id }).select("employeeId").lean();
    for (const s of all) await notify(companyId, s.employeeId, `Your payslip for ${run.period} is ready.`, "/me/pay");
  }
  await audit(companyId, by, `Payroll moved to ${next.replace(/_/g, " ")}`, run.period);
  return run;
}

export async function issueCertificate(input: {
  companyId: Types.ObjectId; employeeId?: Types.ObjectId; recipientName: string; title: string; detail?: string; kind: "training" | "internship";
}) {
  const company = await Company.findById(input.companyId).lean();
  const prefix = (company?.certPrefix || company?.initials || "CO").slice(0, 6).toUpperCase();
  const year = new Date().getFullYear();
  // Continue from the highest number used this year, so numbers keep going up.
  const last = await Certificate.find({ number: new RegExp(`^${prefix}-CRT-${year}-\\d+$`) }).select("number").lean();
  let n = last.reduce((m, c) => Math.max(m, Number(c.number.split("-").pop()) || 0), 0) + 1;
  while (await Certificate.exists({ number: `${prefix}-CRT-${year}-${String(n).padStart(4, "0")}` })) n++;
  return Certificate.create({ ...input, number: `${prefix}-CRT-${year}-${String(n).padStart(4, "0")}` });
}

export async function createInvite(companyId: Types.ObjectId, input: { name: string; email: string; role: Role; employeeId?: Types.ObjectId; invitedBy?: string }) {
  const email = input.email.toLowerCase().trim();
  if (await User.exists({ email })) throw new Error("Someone with this email already has an account.");
  const token = randomToken();
  await User.create({
    email, name: input.name, role: input.role, companyId, employeeId: input.employeeId, status: "invited", inviteToken: token,
    inviteExpires: new Date(Date.now() + 7 * 864e5), invitedBy: input.invitedBy ?? "",
  });
  return token;
}

/* ───────────── Billing and the owner console ───────────── */

/** The platform settings document, created with defaults the first time it is needed. */
export async function platformSettings() {
  const found = await PlatformSettings.findOne({ key: "platform" }).lean();
  if (found) return found;
  await PlatformSettings.updateOne({ key: "platform" }, { $setOnInsert: { key: "platform" } }, { upsert: true });
  return (await PlatformSettings.findOne({ key: "platform" }).lean())!;
}

/** Next invoice number for the year, e.g. INV-2026-0331. Numbers keep going up and never repeat. */
export async function nextInvoiceNumber(year = new Date().getUTCFullYear()): Promise<string> {
  const prefix = `INV-${year}-`;
  const last = await Invoice.find({ number: new RegExp(`^${prefix}\\d+$`) }).select("number").lean();
  let n = last.reduce((m, i) => Math.max(m, Number(i.number.slice(prefix.length)) || 0), 0) + 1;
  while (await Invoice.exists({ number: `${prefix}${String(n).padStart(4, "0")}` })) n++;
  return `${prefix}${String(n).padStart(4, "0")}`;
}

/** Paystack's local fee: cards 1.5% + ₦100 (no ₦100 under ₦2,500), capped at ₦2,000; bank transfers ₦50; USSD 1.5%. */
export function paystackFee(amount: number, method: string): number {
  if (method === "transfer") return 50;
  if (method === "ussd") return Math.round(amount * 0.015);
  if (method !== "card") return 0;
  return Math.min(2000, Math.round(amount * 0.015 + (amount >= 2500 ? 100 : 0)));
}

/** Staff types that count as half a seat on every plan. */
export const HALF_SEAT_TYPES = ["intern", "nysc", "apprentice", "casual"];

/** People and seats for each company (people who have left are not counted). */
export async function seatsByCompany(companyIds?: Types.ObjectId[], halfTypes = HALF_SEAT_TYPES) {
  const match: Record<string, unknown> = { status: { $ne: "exited" } };
  if (companyIds) match.companyId = { $in: companyIds };
  const rows = await Employee.aggregate<{ _id: Types.ObjectId; people: number; half: number }>([
    { $match: match },
    { $group: { _id: "$companyId", people: { $sum: 1 }, half: { $sum: { $cond: [{ $in: ["$staffType", halfTypes] }, 1, 0] } } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { people: r.people, seats: r.people - r.half / 2 }]));
}

/** Record something for the console's activity feed. */
export type EventKind = "trial" | "payment" | "payment_failed" | "plan" | "people" | "company" | "invoice" | "licence" | "support" | "settings";
export async function platformEvent(kind: EventKind, text: string, companyId?: Types.ObjectId | string | null, by = "") {
  await PlatformEvent.create({ kind, text, companyId: companyId ? oid(String(companyId)) : undefined, by });
}

/** "phone", "tablet" or "desktop" from a browser's user-agent text. */
export function deviceFrom(userAgent: string | null | undefined): "phone" | "tablet" | "desktop" {
  const ua = (userAgent ?? "").toLowerCase();
  if (/ipad|tablet|(android(?!.*mobile))/.test(ua)) return "tablet";
  if (/mobi|iphone|android|opera mini|kaios/.test(ua)) return "phone";
  return "desktop";
}
