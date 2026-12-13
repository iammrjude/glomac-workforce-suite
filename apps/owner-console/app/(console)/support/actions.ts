// apps/owner-console/app/(console)/support/actions.ts
"use server";

import { Company, platformEvent, SupportTicket } from "@workforce/db";
import { done, fail, log, mutCtx, str } from "@/lib/actions";
import { idOrNull } from "@/lib/data";
import { PLATFORM_BRAND, queueEmail, urls } from "@workforce/email";

const back = (id: string, f: string) => `/support?${new URLSearchParams({ ...(f ? { f } : {}), t: id })}`;

/** Reply to the client, add an internal note, or close the ticket. Replies show in the client's HR app. */
export async function answerTicket(fd: FormData) {
  const ctx = await mutCtx("support");
  const id = str(fd, "id"), f = str(fd, "f"), mode = str(fd, "mode");
  const t = await SupportTicket.findById(idOrNull(id));
  if (!t) fail("/support", "That ticket wasn’t found.");
  let body = str(fd, "body").slice(0, 5000);
  const now = new Date();
  if (mode === "note") {
    if (!body) fail(back(id, f), "Write the note first.");
    t.messages.push({ from: ctx.user.name, role: "Internal note", body, at: now, glomac: true, internal: true });
    await t.save();
    await log(ctx, "Added internal note to ticket", t.subject ?? "", t.companyId);
    done(back(id, f), "Internal note added. Only Glomac staff can see it.");
  }
  if (!body && t.draft) body = t.draft;
  if (!body && mode === "send") fail(back(id, f), "Write a reply first.");
  if (body) {
    t.messages.push({ from: "Glomac Support", role: ctx.user.name, body, at: now, glomac: true, internal: false });
    if (!t.firstReplyAt) t.firstReplyAt = now;
    t.draft = "";
  }
  if (mode === "close") { t.status = "closed"; t.closedAt = now; }
  else if (body) t.status = "waiting";
  await t.save();
  const c = await Company.findById(t.companyId).select("name").lean();
  // Tell the client there's a reply (the reply itself stays in the app)
  if (body && t.fromEmail) {
    await queueEmail({ to: t.fromEmail, kind: "support_reply", platform: true, brand: PLATFORM_BRAND, companyId: t.companyId, dedupeKey: `support:${t._id}:${t.messages.length}`, data: { first: (t.from ?? "").split(" ")[0], subject: t.subject ?? "your request", link: `${urls.hr()}/settings/support` } }, { now: true });
  }
  await log(ctx, mode === "close" ? "Closed support ticket" : "Replied to support ticket", t.subject ?? "", t.companyId);
  if (mode === "close") await platformEvent("support", `Support ticket closed for ${c?.name ?? "a company"}: ${t.subject}`, t.companyId, ctx.user.name);
  done(back(id, f), mode === "close" ? (body ? "Reply sent and ticket closed." : "Ticket closed.") : "Reply sent. The ticket waits for the client.");
}

/** Keep a reply to send later. */
export async function saveDraft(fd: FormData) {
  await mutCtx("support");
  const id = str(fd, "id"), f = str(fd, "f");
  const t = await SupportTicket.findById(idOrNull(id));
  if (!t) fail("/support", "That ticket wasn’t found.");
  t.draft = str(fd, "body").slice(0, 5000);
  await t.save();
  done(back(id, f), t.draft ? "Draft saved." : "Draft removed.");
}

export async function reopenTicket(fd: FormData) {
  const ctx = await mutCtx("support");
  const id = str(fd, "id"), f = str(fd, "f");
  const t = await SupportTicket.findById(idOrNull(id));
  if (!t) fail("/support", "That ticket wasn’t found.");
  t.status = "open"; t.closedAt = undefined;
  await t.save();
  await log(ctx, "Reopened support ticket", t.subject ?? "", t.companyId);
  done(back(id, f), "Ticket reopened.");
}

/** Give a client 7 days while a payment problem is sorted out: the billing run won't lock them, and a current lock lifts. */
export async function pauseLock(fd: FormData) {
  const ctx = await mutCtx("support");
  const id = str(fd, "id"), f = str(fd, "f");
  const c = await Company.findOne({ _id: idOrNull(str(fd, "companyId")), isGlomac: { $ne: true } });
  if (!c) fail(back(id, f), "That company wasn’t found.");
  c.lockPausedUntil = new Date(Date.now() + 7 * 864e5);
  if (c.status === "read_only") c.status = "active";
  await c.save();
  await log(ctx, "Paused the read-only lock for 7 days", c.name, c._id);
  await platformEvent("company", `Read-only lock paused for 7 days for ${c.name}`, c._id, ctx.user.name);
  done(back(id, f), `${c.name} won’t be locked for the next 7 days.`);
}
