"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Conversation, Employee, Message } from "@workforce/db";
import { done, fail, log, mutCtx, str, strs } from "@/lib/actions";
import { idOrNull } from "@/lib/data";

async function me() {
  const ctx = await mutCtx();
  if (!ctx.employee) fail("/messages", "Messages need a staff record linked to your account.");
  return { ctx, eid: ctx.employee._id };
}

/** Start a chat with one person (reusing an existing one) or a named group. */
export async function startChat(fd: FormData) {
  const { ctx, eid } = await me();
  const ids = [...new Set(strs(fd, "to"))].map(idOrNull).filter((x) => x !== null).filter((x) => String(x) !== String(eid));
  if (!ids.length) fail("/messages/new", "Choose who to message.");
  const real = await Employee.find({ companyId: ctx.company._id, _id: { $in: ids }, status: { $ne: "exited" } }).select("_id").lean();
  if (real.length !== ids.length) fail("/messages/new", "Someone you chose isn’t in your company.");
  const name = str(fd, "name").slice(0, 60);
  if (real.length > 1 && !name) fail("/messages/new", "Give the group a name.");
  let c = real.length === 1 && !name ? await Conversation.findOne({ companyId: ctx.company._id, name: { $in: ["", null] }, participants: { $all: [eid, real[0]!._id], $size: 2 } }) : null;
  if (!c) c = await Conversation.create({ companyId: ctx.company._id, participants: [eid, ...real.map((r) => r._id)], name, lastMessageAt: new Date() });
  const body = str(fd, "body").slice(0, 4000);
  if (body) await Message.create({ companyId: ctx.company._id, conversationId: c._id, senderId: eid, body, readBy: [eid] });
  revalidatePath("/messages");
  redirect(`/messages/${c._id}`);
}

/** Send a message in a chat you're part of. */
export async function send(fd: FormData) {
  const { ctx, eid } = await me();
  const id = idOrNull(str(fd, "id"));
  const body = str(fd, "body").slice(0, 4000);
  const c = id ? await Conversation.findOne({ _id: id, companyId: ctx.company._id, participants: eid }) : null;
  if (!c) fail("/messages", "That chat wasn’t found.");
  if (!body) fail(`/messages/${c._id}`, "Write a message first.");
  await Message.create({ companyId: ctx.company._id, conversationId: c._id, senderId: eid, body, readBy: [eid] });
  c.lastMessageAt = new Date();
  await c.save();
  revalidatePath("/messages", "layout");
  redirect(`/messages/${c._id}#end`);
}

/** Flag a message for HR. Only reported messages are ever seen by HR. */
export async function report(fd: FormData) {
  const { ctx, eid } = await me();
  const m = await Message.findOne({ _id: idOrNull(str(fd, "mid")), companyId: ctx.company._id });
  const c = m ? await Conversation.findOne({ _id: m.conversationId, participants: eid }) : null;
  if (!m || !c) fail("/messages", "That message wasn’t found.");
  m.reported = true;
  await m.save();
  await log(ctx, "Reported a message", `chat ${String(c._id).slice(-6)}`);
  done(`/messages/${c._id}`, "Reported. HR will look at this message.");
}

/** Leave a group chat. */
export async function leaveGroup(fd: FormData) {
  const { ctx, eid } = await me();
  await Conversation.updateOne({ _id: idOrNull(str(fd, "id")), companyId: ctx.company._id, name: { $nin: ["", null] } }, { $pull: { participants: eid } });
  done("/messages", "You left the group.");
}

/** HR: close a report. */
export async function clearReport(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  await Message.updateOne({ _id: idOrNull(str(fd, "mid")), companyId: ctx.company._id }, { $set: { reported: false } });
  await log(ctx, "Closed a message report");
  done("/messages/reported", "Marked as dealt with.");
}
