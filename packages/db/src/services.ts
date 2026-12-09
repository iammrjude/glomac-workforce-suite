import { Types } from "mongoose";
import { hashPassword, randomToken } from "./auth.ts";
import {
  type Role,
  AuditLog, Certificate, Company, CoopMember, Employee, Notification, PAYROLL_STEPS, PayrollRun, Payslip, User,
} from "./models.ts";
import { calculatePay } from "./payroll.ts";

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
}) {
  const email = input.email.toLowerCase().trim();
  if (await User.exists({ email })) throw new Error("An account with this email already exists. Sign in instead.");
  const base = slugify(input.slug || input.companyName);
  let slug = base;
  let i = 1;
  while (await Company.exists({ slug })) slug = `${base}-${++i}`;
  const company = await Company.create({
    name: input.companyName.trim(), slug, initials: initialsOf(input.companyName), size: input.size ?? "", industry: input.industry ?? "",
    phone: input.phone ?? "", email, status: "trial", planKey: "free", trialEndsAt: new Date(Date.now() + 14 * 864e5), setupStep: 1,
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
export async function advancePayrollRun(companyId: Types.ObjectId, runId: string, by: string) {
  const run = await PayrollRun.findOne({ _id: oid(runId), companyId });
  if (!run) throw new Error("Payroll run not found.");
  const idx = PAYROLL_STEPS.indexOf(run.status as (typeof PAYROLL_STEPS)[number]);
  if (idx < 0 || idx >= PAYROLL_STEPS.length - 1) throw new Error("This payroll run is already paid.");
  const next = PAYROLL_STEPS[idx + 1]!;
  run.status = next;
  run.history.push({ step: next, by, at: new Date() });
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
