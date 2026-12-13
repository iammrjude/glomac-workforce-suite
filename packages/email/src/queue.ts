// packages/email/src/queue.ts
/**
 * The email queue. Every email is saved in MongoDB (EmailJob) before it is sent, so nothing is lost
 * if the mail server is down: failed emails are tried again later, up to 5 times.
 *
 * - queueEmail(..., { now: true }) sends straight away (invitations, password resets, codes).
 * - queueEmail(...) without `now` leaves it for the worker (payslips, reminders, reports).
 * - processQueue() is the worker: the owner console calls it every 15 minutes (/api/cron/emails).
 */
import nodemailer, { type Transporter } from "nodemailer";
import { EmailJob } from "@workforce/db";
import type { Types } from "mongoose";
import { dailyLimit, perMinute, senderFor, smtpConfig } from "./config.ts";
import { isKind, renderEmail, type AnyKind, type Brand, type D } from "./templates.ts";

export const MAX_ATTEMPTS = 5;
/** Minutes to wait before trying again after the 1st, 2nd, 3rd and 4th failure. */
export const RETRY_MINUTES = [1, 5, 30, 120];
/** How long a job is held while being sent (if the server dies mid-send, another run picks it up after this). */
const LEASE_MS = 10 * 60_000;
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export type EmailInput = {
  to: string;
  kind: AnyKind;
  brand: Brand;
  data: D;
  /** true for Workforce Suite emails; false (default) for emails in a company's name */
  platform?: boolean;
  companyId?: Types.ObjectId | string | null;
  /** Never queue the same email twice (e.g. "reminder:INV-2026-0318:2") */
  dedupeKey?: string;
  /** Calendar invite (.ics text) */
  ics?: string;
  sendAfter?: Date;
};
export type QueueResult = { queued: boolean; sent: boolean; logged: boolean; duplicate?: boolean; error?: string };

let transport: Transporter | null = null;
function getTransport(): Transporter | null {
  const c = smtpConfig();
  if (!c) return null;
  transport ??= nodemailer.createTransport({
    host: c.host, port: c.port, secure: c.secure,
    auth: c.user ? { user: c.user, pass: c.pass } : undefined,
    // Give up quickly rather than hold up a page; the job is retried later.
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
  return transport;
}

type Job = InstanceType<typeof EmailJob>;

/** Build the message for Nodemailer. Exported for tests. */
export function buildMessage(job: { to: string; kind: string; brand?: unknown; data?: unknown; platform?: boolean | null; ics?: string | null }) {
  if (!isKind(job.kind)) throw new Error(`Unknown email kind: ${job.kind}`);
  const brand = (job.brand ?? { name: "Workforce Suite" }) as Brand;
  const m = renderEmail(job.kind, brand, (job.data ?? {}) as D);
  const s = senderFor(brand, !!job.platform);
  return {
    subject: m.subject,
    message: {
      from: s.from, to: job.to, replyTo: s.replyTo, subject: m.subject, html: m.html, text: m.text,
      ...(job.ics ? { icalEvent: { method: "REQUEST", filename: "invite.ics", content: job.ics } } : {}),
      headers: { "X-Workforce-Kind": job.kind },
    },
    text: m.text,
  };
}

/** How many more emails may go out in the next 24 hours (Infinity when there is no limit). */
async function room(): Promise<number> {
  const max = dailyLimit();
  if (!max) return Infinity;
  const used = await EmailJob.countDocuments({ status: "sent", sentAt: { $gt: new Date(Date.now() - 864e5) } });
  return Math.max(0, max - used);
}

/** Send one claimed job and record what happened. */
async function deliver(job: Job): Promise<"sent" | "logged" | "retry" | "failed"> {
  let built;
  try {
    built = buildMessage(job);
  } catch (e) {
    job.status = "failed"; job.lastError = (e as Error).message.slice(0, 500); job.attempts = (job.attempts ?? 0) + 1;
    await job.save();
    return "failed";
  }
  job.subject = built.subject;
  const t = getTransport();
  if (!t) {
    // No SMTP set up (local development): write it to the log so the link or code can be copied.
    console.info(`[email:${job.kind}] to ${job.to} · ${built.subject}\n${built.text}`);
    job.status = "logged"; job.sentAt = new Date();
    await job.save();
    return "logged";
  }
  try {
    await t.sendMail(built.message);
    job.status = "sent"; job.sentAt = new Date(); job.lastError = "";
    job.attempts = (job.attempts ?? 0) + 1;
    await job.save();
    return "sent";
  } catch (e) {
    job.attempts = (job.attempts ?? 0) + 1;
    job.lastError = String((e as Error).message ?? e).slice(0, 500);
    const wait = RETRY_MINUTES[job.attempts - 1];
    if (job.attempts >= MAX_ATTEMPTS || wait === undefined) job.status = "failed";
    else { job.status = "pending"; job.sendAfter = new Date(Date.now() + wait * 60_000); }
    await job.save();
    console.error(`[email:${job.kind}] to ${job.to} failed (try ${job.attempts}): ${job.lastError}`);
    return job.status === "failed" ? "failed" : "retry";
  }
}

/**
 * Save an email in the queue, and with { now: true } send it straight away.
 * Never throws: a problem is returned, so a page never breaks because of email.
 */
export async function queueEmail(input: EmailInput, opts: { now?: boolean } = {}): Promise<QueueResult> {
  const to = input.to.trim().toLowerCase();
  if (!EMAIL_RE.test(to)) return { queued: false, sent: false, logged: false, error: "No valid email address" };
  let job: Job;
  try {
    const sendNow = opts.now && (await room()) > 0;
    job = await EmailJob.create({
      to, kind: input.kind, brand: input.brand, data: input.data, platform: !!input.platform, ics: input.ics,
      companyId: input.companyId ?? undefined, dedupeKey: input.dedupeKey,
      status: sendNow ? "sending" : "pending",
      sendAfter: sendNow ? new Date(Date.now() + LEASE_MS) : input.sendAfter ?? new Date(),
    });
    if (!sendNow) return { queued: true, sent: false, logged: false };
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return { queued: false, sent: false, logged: false, duplicate: true };
    console.error(`[email:${input.kind}] could not be queued: ${(e as Error).message}`);
    return { queued: false, sent: false, logged: false, error: "Could not save the email" };
  }
  const r = await deliver(job);
  return { queued: true, sent: r === "sent", logged: r === "logged", error: r === "retry" || r === "failed" ? job.lastError ?? "" : undefined };
}

/** Take the next job that is due, so two workers never send the same email. */
async function claim(): Promise<Job | null> {
  const now = new Date();
  return EmailJob.findOneAndUpdate(
    { status: { $in: ["pending", "sending"] }, sendAfter: { $lte: now } },
    { $set: { status: "sending", sendAfter: new Date(now.getTime() + LEASE_MS) } },
    { sort: { sendAfter: 1 }, returnDocument: "after" },
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The worker: send emails that are due, oldest first, until `max` are done or about `budgetMs` has passed.
 * Respects EMAIL_DAILY_LIMIT and EMAIL_PER_MINUTE. Safe to run several at once.
 */
export async function processQueue({ max = 200, budgetMs = 45_000 }: { max?: number; budgetMs?: number } = {}) {
  const start = Date.now();
  const out = { sent: 0, logged: 0, retry: 0, failed: 0, waiting: 0, limitReached: false };
  let left = await room();
  const gap = perMinute() ? Math.ceil(60_000 / perMinute()) : 0;
  for (let i = 0; i < max && Date.now() - start < budgetMs; i++) {
    if (left <= 0) { out.limitReached = true; break; }
    const job = await claim();
    if (!job) break;
    const r = await deliver(job);
    out[r]++;
    if (r === "sent") left--;
    if (gap && r === "sent") await sleep(gap);
  }
  out.waiting = await EmailJob.countDocuments({ status: { $in: ["pending", "sending"] } });
  return out;
}

/** Try a failed email again (from the console's email log). */
export async function retryEmail(id: Types.ObjectId | string) {
  await EmailJob.updateOne({ _id: id, status: "failed" }, { $set: { status: "pending", attempts: 0, sendAfter: new Date(), lastError: "" } });
}
