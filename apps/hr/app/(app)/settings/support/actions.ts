"use server";

import { redirect } from "next/navigation";
import { platformEvent, SupportTicket } from "@workforce/db";
import { done, fail, str } from "@/lib/actions";
import { getCtx } from "@/lib/session";

const CATS = ["billing", "feature", "payroll", "howto", "other"] as const;
const ROLE_NAME: Record<string, string> = { owner: "Owner", hr: "HR" };

/** Owners and HR can contact Glomac, even while the workspace is read-only (often the reason they write). */
async function supportCtx() {
  const ctx = await getCtx();
  if (ctx.role !== "owner" && ctx.role !== "hr") redirect("/no-access");
  return ctx;
}

export async function openTicket(fd: FormData) {
  const ctx = await supportCtx();
  const subject = str(fd, "subject").slice(0, 120), body = str(fd, "body").slice(0, 5000);
  const category = CATS.find((c) => c === str(fd, "category")) ?? "other";
  if (!subject || !body) fail("/settings/support", "Add a subject and tell us what happened.");
  const recent = await SupportTicket.countDocuments({ companyId: ctx.company._id, createdAt: { $gte: new Date(Date.now() - 3600e3) } });
  if (recent >= 10) fail("/settings/support", "You’ve sent a lot of messages in the last hour. Please wait a little before sending more.");
  const now = new Date();
  const role = ROLE_NAME[ctx.role] ?? "Staff";
  const t = await SupportTicket.create({
    companyId: ctx.company._id, subject, category, from: ctx.user.name, fromRole: role, fromEmail: ctx.user.email, status: "open",
    priority: category === "billing" && (ctx.company.status === "read_only" || ctx.company.status === "suspended") ? "high" : "normal",
    messages: [{ from: ctx.user.name, role, body, at: now, glomac: false, internal: false }],
  });
  await platformEvent("support", `${ctx.company.name} opened a support ticket: ${subject}`, ctx.company._id, ctx.user.name);
  done(`/settings/support?t=${t._id}`, "Message sent to Glomac support. Replies show here.");
}

export async function replyTicket(fd: FormData) {
  const ctx = await supportCtx();
  const id = str(fd, "id");
  const t = /^[a-f0-9]{24}$/i.test(id) ? await SupportTicket.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!t) fail("/settings/support", "That conversation wasn’t found.");
  const body = str(fd, "body").slice(0, 5000);
  if (!body) fail(`/settings/support?t=${id}`, "Write your message first.");
  t.messages.push({ from: ctx.user.name, role: ROLE_NAME[ctx.role] ?? "Staff", body, at: new Date(), glomac: false, internal: false });
  t.status = "open"; t.closedAt = undefined;
  await t.save();
  done(`/settings/support?t=${id}`, "Message sent.");
}
