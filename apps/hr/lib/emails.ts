// apps/hr/lib/emails.ts
import "server-only";
import { after } from "next/server";
import type { Types } from "mongoose";
import { Employee, Job, Payslip } from "@workforce/db";
import { brandOf, lagosDate, naira, emailEnabled, fromLine, processQueue, queueEmail, renderEmail as render, urls, type AnyKind, type Brand, type D } from "@workforce/email";

/** Email templates live in packages/email. This file connects them to the HR app. */
export { compose, EMAIL_KINDS, EMAIL_LABEL, type Brand, type EmailKind } from "@workforce/email";

/** For the previews under Settings → Emails: the rendered email and who it appears to come from. */
export function renderEmail(kind: AnyKind, b: Brand, d: D) {
  return { ...render(kind, b, d), from: fromLine(b) };
}

/** Full link into the HR app, for emails. */
export const hrLink = (path: string) => `${urls.hr()}${path}`;

/** Show links and codes on screen only on test sites, and only while emails aren't really being sent. */
export const showDevLinks = () => !emailEnabled() && (process.env.NODE_ENV !== "production" || process.env.SHOW_DEV_LINKS === "1");

type CompanyLike = { _id: Types.ObjectId; name: string; initials?: string | null; email?: string | null; phone?: string | null; colors?: Brand["colors"] };

/**
 * Send (or queue) an email in a company's name. `now` sends it straight away; otherwise the email worker
 * sends it within 15 minutes. Never throws, so a failed email never breaks the page.
 */
export function companyEmail(company: CompanyLike, to: string | null | undefined, kind: AnyKind, data: D, opts: { now?: boolean; dedupeKey?: string; ics?: string } = {}) {
  if (!to) return Promise.resolve({ queued: false, sent: false, logged: false });
  return queueEmail({ to, kind, brand: brandOf(company), data, companyId: company._id, dedupeKey: opts.dedupeKey, ics: opts.ics }, { now: opts.now });
}

/**
 * Email someone their invitation to the HR workspace. `now` sends it straight away; otherwise it is queued and
 * sent in batches. The same token is never emailed twice (dedupe), so it is safe to call again for a resend.
 */
export function inviteEmail(company: CompanyLike, by: string, who: { name: string; email: string; role: string }, token: string, now: boolean) {
  return companyEmail(company, who.email, "invite", {
    first: firstName(who.name), by, role: roleLabel(who.role), expires: lagosDate(Date.now() + 7 * 864e5, true), link: hrLink(`/invite/${token}`),
  }, { now, dedupeKey: `invite:${token}` });
}

/** After the page has answered, send the first emails in the queue (for bulk emails such as payslips). */
export function sendQueuedSoon() {
  after(async () => {
    try { await processQueue({ max: 25, budgetMs: 20_000 }); } catch (e) { console.error("[email] queue run failed", e); }
  });
}

/** First name for greetings. */
export const firstName = (name?: string | null) => (name ?? "").trim().split(/\s+/)[0] || "there";
export const roleLabel = (role: string) => ({ owner: "a company owner", hr: "an HR officer", manager: "a line manager", employee: "a staff member", intern: "an intern", auditor: "an auditor", finance: "a finance officer" })[role] ?? role;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2026-12" → "December 2026" */
export const monthName = (period: string, withYear = true) => {
  const [y, m] = period.split("-").map(Number);
  return `${MONTHS[(m ?? 1) - 1] ?? period}${withYear ? ` ${y}` : ""}`;
};

/**
 * Payroll is paid: queue a "payslip ready" email (design P2) for everyone with an email address.
 * The worker sends them in batches; the first batch goes straight after the page answers.
 */
export async function queuePayslips(company: CompanyLike, run: { _id: Types.ObjectId; period: string; payDate?: Date | null; paidAt?: Date | null }) {
  const slips = await Payslip.find({ runId: run._id }).select("employeeId net").lean();
  const people = new Map((await Employee.find({ _id: { $in: slips.map((s) => s.employeeId) } }).select("name email bankName accountLast4").lean()).map((e) => [String(e._id), e]));
  let n = 0;
  for (const s of slips) {
    const e = people.get(String(s.employeeId));
    if (!e?.email) continue;
    const r = await companyEmail(company, e.email, "payslip", {
      first: firstName(e.name), month: monthName(run.period, false), period: monthName(run.period), net: naira(s.net ?? 0),
      bank: [e.bankName, e.accountLast4 ? `••••${e.accountLast4}` : ""].filter(Boolean).join(" ") || "Your bank account",
      date: lagosDate(run.payDate ?? run.paidAt ?? new Date()), link: hrLink("/me/pay"),
    }, { dedupeKey: `payslip:${s._id}` });
    if (r.queued) n++;
  }
  if (n) sendQueuedSoon();
  return n;
}

/** The offer is sent (design P5). Candidates have no account, so they answer by replying. */
export async function emailOffer(company: CompanyLike, offer: { _id: Types.ObjectId; salary?: number | null; startDate?: Date | null; respondBy?: Date | null }, app: { name: string; email?: string | null; jobId?: Types.ObjectId | null } | null) {
  if (!app?.email) return;
  const job = app.jobId ? await Job.findById(app.jobId).select("title").lean() : null;
  await companyEmail(company, app.email, "offer", {
    first: firstName(app.name), name: app.name, role: job?.title ?? "the role we discussed", pay: naira(offer.salary ?? 0),
    start: offer.startDate ? lagosDate(offer.startDate, true) : "", by: offer.respondBy ? lagosDate(offer.respondBy, true) : "",
  }, { now: true, dedupeKey: `offer:${offer._id}` });
}
