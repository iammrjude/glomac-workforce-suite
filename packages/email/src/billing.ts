// packages/email/src/billing.ts
import type { Types } from "mongoose";
import { Company, Invoice, Plan, platformEvent, User } from "@workforce/db";
import { lagosDate, naira, PLATFORM_BRAND, urls } from "./config.ts";
import { queueEmail } from "./queue.ts";

/**
 * Recording that an invoice was paid. The owner console (paid by bank transfer, marked by Console Sales)
 * and Paystack (card, bank transfer or USSD, automatic) both use this, so both do exactly the same thing.
 */

type Inv = InstanceType<typeof Invoice>;
export const invoiceTotal = (i: { amount?: number | null; vat?: number | null }) => (i.amount ?? 0) + (i.vat ?? 0);
const overdue = (i: { status?: string | null; dueAt?: Date | null; void?: boolean | null }) => i.status !== "paid" && !i.void && !!i.dueAt && new Date(i.dueAt).getTime() < Date.now();
const first = (name?: string | null) => (name ?? "").trim().split(/\s+/)[0] || "there";
export const PAY_METHOD_LABEL: Record<string, string> = { card: "Card", transfer: "Bank transfer", ussd: "USSD" };

/** A company's Company Owner, who gets billing emails (falls back to the company's own email). */
export async function ownerOf(companyId: Types.ObjectId | string) {
  const u = await User.findOne({ companyId, role: "owner", status: { $in: ["active", "invited"] } }).sort({ status: 1, createdAt: 1 }).select("email name").lean();
  if (u?.email) return { email: u.email, name: u.name };
  const c = await Company.findById(companyId).select("email name").lean();
  return c?.email ? { email: c.email, name: c.name } : null;
}

/** The "Payment received" email to the Company Owner. Never sent twice for the same invoice. */
export async function emailReceipt(inv: Inv) {
  const o = await ownerOf(inv.companyId);
  if (!o) return { queued: false, sent: false, logged: false };
  const c = await Company.findById(inv.companyId).select("name").lean();
  return queueEmail({
    to: o.email, kind: "receipt", platform: true, brand: PLATFORM_BRAND, companyId: String(inv.companyId), dedupeKey: `receipt:${inv.number}`,
    data: {
      first: first(o.name), company: c?.name ?? "your company", number: inv.number, amount: naira(invoiceTotal(inv)), date: inv.paidAt ? lagosDate(inv.paidAt, true) : "",
      method: PAY_METHOD_LABEL[inv.method ?? ""] ?? (inv.method || ""), reference: inv.reference ?? "", link: `${urls.hr()}/settings/billing/invoices/${inv.number}`,
    },
  }, { now: true });
}

/**
 * Mark an invoice paid and apply what follows: a plan-change invoice moves the company to that plan and ends its trial;
 * a read-only workspace reopens when nothing else is overdue; a receipt is emailed. Does nothing if already paid.
 */
export async function recordInvoicePayment(inv: Inv, p: { method: string; paidAt?: Date; reference?: string; fee?: number; by: string }) {
  if (inv.status === "paid") return { already: true, planChanged: "", company: null };
  inv.status = "paid";
  inv.paidAt = p.paidAt ?? new Date();
  inv.method = p.method;
  inv.fee = p.fee ?? 0;
  inv.reference = (p.reference ?? "").slice(0, 80);
  inv.failedAt = undefined;
  inv.failReason = "";
  await inv.save();
  const company = await Company.findById(inv.companyId);
  let planChanged = "";
  if (company && inv.kind === "plan_change" && inv.planKey) {
    const plan = await Plan.findOne({ key: inv.planKey }).lean();
    company.planKey = inv.planKey;
    if (inv.cycle) company.billing = inv.cycle;
    if (company.status === "trial") { company.status = "active"; company.trialEndsAt = undefined; }
    if (inv.periodEnd) company.nextInvoiceAt = new Date(Date.UTC(inv.periodEnd.getUTCFullYear(), inv.periodEnd.getUTCMonth(), inv.periodEnd.getUTCDate() + 1));
    await company.save();
    planChanged = plan?.name ?? inv.planKey;
  }
  if (company && company.status === "read_only") {
    const stillLate = (await Invoice.find({ companyId: company._id, status: { $ne: "paid" }, void: { $ne: true } }).lean()).some((i) => overdue(i));
    if (!stillLate) { company.status = "active"; company.trialEndsAt = undefined; await company.save(); }
  }
  await emailReceipt(inv);
  await platformEvent("payment", `${company?.name ?? "A company"} paid ${inv.number}${p.method ? ` by ${(PAY_METHOD_LABEL[p.method] ?? p.method).toLowerCase()}` : ""}`, inv.companyId, p.by);
  return { already: false, planChanged, company };
}
