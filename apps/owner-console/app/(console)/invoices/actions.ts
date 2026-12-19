// apps/owner-console/app/(console)/invoices/actions.ts
"use server";

import { Company, Invoice, nextInvoiceNumber, Plan, paystackFee, platformEvent, platformSettings } from "@workforce/db";
import { recordInvoicePayment } from "@workforce/email";
import { date, done, fail, log, mutCtx, num, str } from "@/lib/actions";
import { idOrNull, isOverdue, naira, total } from "@/lib/data";
import { emailInvoice, remind } from "@/lib/billing";

const METHODS = ["card", "transfer", "ussd", "bank"] as const;

async function invoice(number: string) {
  const inv = /^INV-\d{4}-\d{4,}$/.test(number) ? await Invoice.findOne({ number }) : null;
  if (!inv) fail("/invoices", "That invoice wasn’t found.");
  return inv;
}


export async function sendReminder(fd: FormData) {
  const ctx = await mutCtx("invoices");
  const inv = await invoice(str(fd, "number"));
  if (inv.status === "paid") fail(`/invoices/${inv.number}`, "This invoice is already paid.");
  const r = await remind(inv, true);
  await log(ctx, "Sent payment reminder", inv.number, inv.companyId);
  done(str(fd, "back") || "/invoices", r.sent ? `Reminder for ${inv.number} emailed to the owner.` : r.logged ? `Reminder for ${inv.number} recorded. Email isn’t set up (no SMTP settings), so it was written to the server log.` : r.queued ? `Reminder for ${inv.number} couldn’t be sent yet; it will be tried again automatically.` : `Reminder for ${inv.number} recorded, but the company has no owner email.`);
}

export async function remindAll() {
  const ctx = await mutCtx("invoices");
  const unpaid = await Invoice.find({ status: { $ne: "paid" }, void: { $ne: true } });
  const late = unpaid.filter((i) => isOverdue(i));
  // Queued: the email worker sends them within 15 minutes
  for (const i of late) await remind(i);
  await log(ctx, "Sent reminders for all overdue invoices", `${late.length}`);
  done("/invoices", late.length ? `${late.length} reminder${late.length === 1 ? " is" : "s are"} on the way to the owners.` : "Nothing is overdue.");
}

/** Record a payment received outside Paystack (or confirm one). Unlocks the workspace if nothing else is overdue. */
export async function markPaid(fd: FormData) {
  const ctx = await mutCtx("invoices");
  const inv = await invoice(str(fd, "number"));
  const back = `/invoices/${inv.number}/paid`;
  if (inv.status === "paid") fail(`/invoices/${inv.number}`, "This invoice is already paid.");
  if (inv.void) fail(`/invoices/${inv.number}`, "This invoice was cancelled. If they paid it anyway, create a new invoice for the amount and mark that one paid.");
  const method = METHODS.find((m) => m === str(fd, "method"));
  if (!method) fail(back, "Choose how they paid.");
  const paidAt = date(fd, "paidAt") ?? new Date();
  if (paidAt.getTime() > Date.now() + 864e5) fail(back, "The payment date can’t be in the future.");
  const m = method === "bank" ? "transfer" : method;
  /* The same steps as a Paystack payment: plan change, reopen a read-only workspace, receipt email. */
  const r = await recordInvoicePayment(inv, { method: m, paidAt, reference: str(fd, "reference"), fee: method === "bank" ? 0 : paystackFee(total(inv), method), by: ctx.user.name });
  await log(ctx, "Marked invoice as paid", `${inv.number} · ${method}`, inv.companyId);
  const changed = r.planChanged && r.company ? ` ${r.company.name} is now on the ${r.planChanged} plan.` : "";
  done(`/invoices/${inv.number}`, `${inv.number} marked as paid. A receipt has been sent to the owner.${changed}`);
}

/** A one-off invoice (set-up fee, add-on, adjustment). VAT is added from Owner settings. */
export async function newInvoice(fd: FormData) {
  const ctx = await mutCtx("invoices");
  const back = "/invoices/new";
  const company = await Company.findOne({ _id: idOrNull(str(fd, "companyId")), isGlomac: { $ne: true } }).lean();
  if (!company) fail(back, "Choose a company.");
  const amount = num(fd, "amount");
  if (!(amount > 0) || amount > 1e9) fail(back, "Enter the amount before VAT.");
  const description = str(fd, "description").slice(0, 120);
  if (!description) fail(back, "Describe what the invoice is for.");
  const issued = date(fd, "issuedAt") ?? new Date();
  const start = date(fd, "periodStart"), end = date(fd, "periodEnd");
  if (start && end && end < start) fail(back, "The period ends before it starts.");
  const settings = await platformSettings();
  const vat = Math.round(amount * (settings.billing?.vatPercent ?? 7.5)) / 100;
  const plan = await Plan.findOne({ key: company.planKey }).lean();
  const number = await nextInvoiceNumber(issued.getUTCFullYear());
  const inv = await Invoice.create({
    companyId: company._id, number, planKey: company.planKey, amount, vat, status: "due", issuedAt: issued, dueAt: issued, kind: "manual",
    period: issued.toISOString().slice(0, 7), periodStart: start, periodEnd: end, lines: [{ description, detail: str(fd, "detail").slice(0, 120) || (plan ? `${plan.name} plan` : ""), qty: 1, price: amount }],
  });
  await log(ctx, "Created invoice", `${number} · ${naira(amount + vat)}`, company._id);
  await platformEvent("invoice", `${number} issued to ${company.name}`, company._id, ctx.user.name);
  const r = await emailInvoice(inv, true);
  done(`/invoices/${number}`, `${number} created for ${company.name}.${r.sent ? " It has been emailed to the owner." : ""}`);
}

/** Cancel an unpaid invoice raised by mistake. It stays on record, marked cancelled. */
export async function voidInvoice(fd: FormData) {
  const ctx = await mutCtx("invoices");
  const inv = await invoice(str(fd, "number"));
  if (inv.status === "paid") fail(`/invoices/${inv.number}`, "A paid invoice can’t be cancelled.");
  inv.void = true;
  await inv.save();
  await log(ctx, "Cancelled invoice", inv.number, inv.companyId);
  done("/invoices", `${inv.number} cancelled.`);
}
