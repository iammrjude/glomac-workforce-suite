// apps/owner-console/lib/billing.ts
import "server-only";
import type { Types } from "mongoose";
import { Company, Invoice, Licence, nextInvoiceNumber, Plan, platformEvent, platformSettings, seatsOf, syncAllTimesheets, User } from "@workforce/db";
import { brandOf, emailReceipt, lagosDate, nextReportRun, ownerOf, PLATFORM_BRAND, queueEmail, urls, type AnyKind, type D, type Frequency } from "@workforce/email";
import { DAY, daysLate, isOverdue, naira, total } from "./data";
import { payNote } from "./payments";

const first = (name?: string | null) => (name ?? "").trim().split(/\s+/)[0] || "there";
const hr = (path: string) => `${urls.hr()}${path}`;
const invoiceLink = (number: string) => hr(`/settings/billing/invoices/${number}`);

/** A company's owner, who gets billing emails. Shared with Paystack payments (packages/email/src/billing.ts). */
export { ownerOf };

/** Send (now) or queue a Workforce Suite email to a company's owner. */
async function toOwner(companyId: Types.ObjectId | string, kind: AnyKind, data: D, opts: { now?: boolean; dedupeKey?: string } = {}) {
  const o = await ownerOf(companyId);
  if (!o) return { queued: false, sent: false, logged: false };
  return queueEmail({ to: o.email, kind, platform: true, brand: PLATFORM_BRAND, companyId: String(companyId), dedupeKey: opts.dedupeKey, data: { first: first(o.name), ...data } }, { now: opts.now });
}

/** A payment reminder for an unpaid invoice. `now`: send straight away (the console's buttons). */
export async function remind(inv: InstanceType<typeof Invoice>, now = false) {
  const c = await Company.findById(inv.companyId).select("name").lean();
  const s = await platformSettings();
  const r = await toOwner(inv.companyId, "reminder", {
    company: c?.name ?? "your company", number: inv.number, amount: naira(total(inv)), due: inv.dueAt ? lagosDate(inv.dueAt, true) : "",
    days: String(daysLate(inv)), readOnly: String(s.billing?.readOnlyAfterDays ?? 30), link: invoiceLink(inv.number), pay: await payNote(inv.number),
  }, { now, dedupeKey: `reminder:${inv.number}:${inv.remindersSent.length + 1}` });
  inv.remindersSent.push(new Date());
  await inv.save();
  return r;
}

/** "Invoice issued" email. */
export async function emailInvoice(inv: InstanceType<typeof Invoice>, now = false) {
  const c = await Company.findById(inv.companyId).select("name").lean();
  const period = inv.periodStart && inv.periodEnd ? `${lagosDate(inv.periodStart)} – ${lagosDate(inv.periodEnd)}` : inv.period ?? "";
  return toOwner(inv.companyId, "invoice", {
    company: c?.name ?? "your company", number: inv.number, amount: naira(total(inv)), period, due: inv.dueAt ? lagosDate(inv.dueAt, true) : "on receipt", link: invoiceLink(inv.number), pay: await payNote(inv.number),
  }, { now, dedupeKey: `invoice:${inv.number}` });
}

/** "Payment received" email (shared with Paystack payments). */
export { emailReceipt };

const midnight = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const addMonths = (d: Date, n: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, d.getUTCDate()));

/**
 * Monthly and yearly invoices. For each paying company whose next invoice date has come:
 * the plan price (or agreed Enterprise price) plus monthly add-ons, plus VAT; due in 7 days.
 * Free, trial, suspended and Glomac's own workspace are skipped. Never creates two invoices for the same period.
 */
export async function createDueInvoices(now = Date.now()) {
  const s = await platformSettings();
  const vatPct = s.billing?.vatPercent ?? 7.5, yearlyMonths = s.pricing?.yearlyMonths ?? 10;
  const plans = new Map((await Plan.find().lean()).map((p) => [p.key, p]));
  const companies = await Company.find({ isGlomac: { $ne: true }, status: { $in: ["active", "read_only"] }, planKey: { $ne: "free" } });
  let created = 0;
  for (const c of companies) {
    if (!c.nextInvoiceAt) {
      // First run for this company: carry on from the end of its last invoice, so nothing is billed twice.
      const last = await Invoice.findOne({ companyId: c._id, void: { $ne: true }, periodEnd: { $ne: null } }).sort({ periodEnd: -1 }).select("periodEnd").lean();
      c.nextInvoiceAt = last?.periodEnd ? midnight(new Date(last.periodEnd.getTime() + DAY)) : midnight(new Date(now));
      await c.save();
    }
    if (c.nextInvoiceAt.getTime() > now) continue;
    const plan = plans.get(c.planKey);
    if (!plan) continue;
    const yearly = c.billing === "yearly", months = yearly ? 12 : 1;
    const start = midnight(c.nextInvoiceAt), next = addMonths(start, months), end = new Date(next.getTime() - DAY);
    const base = c.customPrice > 0 ? c.customPrice * (yearly ? yearlyMonths : 1) : yearly ? plan.priceYearly : plan.priceMonthly;
    const lines = [{ description: `${plan.name} plan`, detail: yearly ? "12 months, billed yearly" : "Monthly", qty: 1, price: base }];
    for (const key of c.addOns ?? []) {
      const a = (s.addOns ?? []).find((x) => x.key === key);
      // Add-ons priced "each" (like background checks) are billed by hand when used
      if (a && a.unit === "month" && (a.price ?? 0) > 0) lines.push({ description: a.name ?? key, detail: yearly ? "12 months" : "Monthly", qty: months, price: a.price ?? 0 });
    }
    const amount = lines.reduce((sum, l) => sum + l.qty * l.price, 0);
    c.nextInvoiceAt = next;
    if (amount <= 0) { await c.save(); continue; }
    const issued = new Date(now);
    try {
      const inv = await Invoice.create({
        companyId: c._id, number: await nextInvoiceNumber(issued.getUTCFullYear()), period: start.toISOString().slice(0, 7), planKey: plan.key,
        amount, vat: Math.round((amount * vatPct) / 100), status: "due", issuedAt: issued, dueAt: new Date(now + 7 * DAY),
        periodStart: start, periodEnd: end, lines, kind: "subscription", cycle: yearly ? "yearly" : "monthly", cycleKey: `sub:${c._id}:${start.toISOString().slice(0, 10)}`,
      });
      created++;
      await platformEvent("invoice", `${inv.number} issued to ${c.name} (${yearly ? "yearly" : "monthly"})`, c._id, "Billing run");
      await emailInvoice(inv);
    } catch (e) {
      if ((e as { code?: number }).code !== 11000) throw e; // 11000: already invoiced for this period
    }
    await c.save();
  }
  return created;
}

/** Trial ending in 3 days, and licences ending in 30 and 7 days. Each email goes once. */
export async function sendNotices(now = Date.now()) {
  let n = 0;
  const trials = await Company.find({ status: "trial", isGlomac: { $ne: true }, trialEndsAt: { $gt: new Date(now), $lte: new Date(now + 3 * DAY) } }).select("name trialEndsAt").lean();
  for (const c of trials) {
    const days = Math.max(1, Math.ceil((c.trialEndsAt!.getTime() - now) / DAY));
    const r = await toOwner(c._id, "trial_ending", { company: c.name, date: lagosDate(c.trialEndsAt!, true), days: String(days), link: hr("/settings/billing") }, { dedupeKey: `trial-ending:${c._id}:${c.trialEndsAt!.toISOString().slice(0, 10)}` });
    if (r.queued) n++;
  }
  const keys = await Licence.find({ status: "active", hosting: "self", expiresAt: { $gt: new Date(now), $lte: new Date(now + 30 * DAY) } }).select("companyId key expiresAt").lean();
  for (const k of keys) {
    const days = Math.ceil((k.expiresAt!.getTime() - now) / DAY);
    const step = days <= 7 ? 7 : 30;
    const c = await Company.findById(k.companyId).select("name").lean();
    const r = await toOwner(k.companyId, "licence", { company: c?.name ?? "your company", key: k.key.slice(0, 9) + "…", expires: lagosDate(k.expiresAt!, true), days: String(days) }, { dedupeKey: `licence:${k.key}:${k.expiresAt!.toISOString().slice(0, 10)}:${step}` });
    if (r.queued) n++;
  }
  return n;
}

/**
 * I7: scheduled reports. Each person chosen gets an email with a link to the report (never the figures).
 * People who are no longer owners or HR are taken off; with nobody left, the schedule stops.
 */
export async function runScheduledReports(now = Date.now()) {
  const due = await Company.find({ status: { $in: ["trial", "active", "read_only"] }, "savedReports.schedule.nextRunAt": { $lte: new Date(now) } });
  let sent = 0;
  for (const c of due) {
    for (const r of c.savedReports) {
      const sc = r.schedule;
      if (!sc || sc.frequency === "none" || !sc.nextRunAt || sc.nextRunAt.getTime() > now) continue;
      const people = await User.find({ _id: { $in: sc.recipients }, companyId: c._id, role: { $in: ["owner", "hr"] }, status: "active" }).select("name email").lean();
      const day = new Date(now).toISOString().slice(0, 10);
      for (const u of people) {
        const q = await queueEmail({
          to: u.email, kind: "report", brand: brandOf(c), companyId: c._id, dedupeKey: `report:${c._id}:${r._id}:${day}:${u._id}`,
          data: { first: first(u.name), name: r.name ?? "Report", often: sc.frequency === "weekly" ? "weekly" : "monthly", date: lagosDate(now, true), link: hr(`/reports?${r.query ?? ""}`) },
        });
        if (q.queued) sent++;
      }
      sc.recipients = people.map((p) => p._id) as unknown as typeof sc.recipients;
      sc.lastRunAt = new Date(now);
      if (!people.length) { sc.frequency = "none"; sc.nextRunAt = undefined; }
      else sc.nextRunAt = nextReportRun(sc.frequency as Frequency, sc.day ?? 1, new Date(now));
    }
    await c.save();
  }
  return sent;
}

/**
 * The daily billing run (called by the cron route):
 * marks invoices overdue, sends reminders on the reminder days, moves workspaces to read-only or suspended
 * when invoices stay unpaid, makes workspaces read-only when a trial ends unpaid, and expires licence keys.
 * Each change is emailed to the company's owner. Safe to run more than once a day.
 */
export async function billingRun(now = Date.now()) {
  const s = await platformSettings();
  const b = s.billing!;
  const roAfter = b.readOnlyAfterDays ?? 30, susAfter = b.suspendAfterDays ?? 60;
  const out = { overdue: 0, reminders: 0, readOnly: 0, suspended: 0, trialsEnded: 0, movedToFree: 0, lapsed: 0, keysExpired: 0 };

  const unpaid = await Invoice.find({ status: { $ne: "paid" }, void: { $ne: true } });
  const worst = new Map<string, { late: number; number: string }>();
  for (const inv of unpaid) {
    if (!isOverdue(inv, now)) continue;
    if (inv.kind === "plan_change") {
      // A plan request nobody paid lapses: it is cancelled, never chased, and never locks the workspace.
      inv.void = true; await inv.save(); out.lapsed++;
      await platformEvent("invoice", `Plan request ${inv.number} lapsed unpaid and was cancelled`, inv.companyId, "Billing run");
      continue;
    }
    if (inv.status !== "overdue") { inv.status = "overdue"; await inv.save(); out.overdue++; }
    const late = daysLate(inv, now);
    const id = String(inv.companyId);
    if (late >= (worst.get(id)?.late ?? -1)) worst.set(id, { late, number: inv.number });
    if (b.autoReminders !== false) {
      // One reminder per reminder day that has passed and not been covered yet
      const due = (b.reminderDays ?? []).filter((d) => late >= d).length;
      if (inv.remindersSent.length < due && !inv.remindersSent.some((d) => now - new Date(d as unknown as Date).getTime() < DAY)) { await remind(inv); out.reminders++; }
    }
  }

  for (const [id, { late, number }] of worst) {
    const c = await Company.findById(id);
    if (!c || c.isGlomac) continue;
    if (c.lockPausedUntil && c.lockPausedUntil.getTime() > now) continue;
    const reason = `invoice ${number} is ${late} days overdue`;
    if (late >= susAfter && c.status !== "suspended") {
      c.status = "suspended"; c.lockReason = "billing"; await c.save(); out.suspended++;
      await platformEvent("company", `${c.name} suspended: invoice ${late} days overdue`, c._id, "Billing run");
      await toOwner(c._id, "suspended", { company: c.name, reason, link: hr("/settings/billing") }, { dedupeKey: `suspended:${c._id}:${number}` });
    } else if (late >= roAfter && late < susAfter && c.status !== "read_only" && c.status !== "suspended") {
      c.status = "read_only"; c.lockReason = "billing"; await c.save(); out.readOnly++;
      await platformEvent("company", `${c.name} moved to read-only: invoice ${late} days overdue`, c._id, "Billing run");
      await toOwner(c._id, "read_only", { company: c.name, reason, link: hr("/settings/billing") }, { dedupeKey: `read-only:${c._id}:${number}` });
    }
  }

  const trials = await Company.find({ status: "trial", trialEndsAt: { $lt: new Date(now) }, isGlomac: { $ne: true } });
  const free = await Plan.findOne({ key: "free", active: true }).select("maxPeople name").lean();
  for (const c of trials) {
    // Small enough for the Free plan: the trial ends on Free, with nothing locked.
    if (free && (await seatsOf(c._id)) <= (free.maxPeople ?? 10)) {
      c.status = "active"; c.planKey = "free"; c.trialEndsAt = undefined; c.lockReason = ""; await c.save(); out.movedToFree++;
      await platformEvent("trial", `${c.name}’s trial ended; it fits the ${free.name ?? "Free"} plan and stays active on it`, c._id, "Billing run");
      await toOwner(c._id, "trial_free", { company: c.name, plan: free.name ?? "Free", max: String(free.maxPeople ?? 10), link: hr("/settings/billing") }, { dedupeKey: `trial-free:${c._id}` });
      continue;
    }
    // Too big for Free: the trial ends read-only (nothing is deleted) until they pay for a plan
    c.status = "read_only"; c.lockReason = "billing"; await c.save(); out.trialsEnded++;
    await platformEvent("trial", `${c.name}’s trial ended unpaid; the workspace is read-only`, c._id, "Billing run");
    await toOwner(c._id, "read_only", { company: c.name, reason: `${c.name}’s free trial ended on ${lagosDate(c.trialEndsAt!, true)}`, link: hr("/settings/billing") }, { dedupeKey: `trial-ended:${c._id}` });
  }

  const keys = await Licence.updateMany({ status: { $in: ["active", "trial"] }, expiresAt: { $lt: new Date(now) } }, { $set: { status: "expired" } });
  out.keysExpired = keys.modifiedCount;
  return out;
}

/** Everything the daily cron does, in order. */
export async function dailyRun(now = Date.now()) {
  const invoicesCreated = await createDueInvoices(now);
  const billing = await billingRun(now);
  const notices = await sendNotices(now);
  const reports = await runScheduledReports(now);
  const timesheets = await syncAllTimesheets(new Date(now));
  return { invoicesCreated, ...billing, notices, reportEmails: reports, timesheets };
}
