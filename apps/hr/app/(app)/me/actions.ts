// apps/hr/app/(app)/me/actions.ts
"use server";

import { Employee, LeaveRequest, notify, Notification, oid, Task, User } from "@workforce/db";
import { hashPassword, verifyPassword } from "@workforce/db/auth";
import { date, done, fail, log, mutCtx, str } from "@/lib/actions";
import { idOrNull } from "@/lib/data";
import { startSession } from "@/lib/session";
import { passwordProblem } from "../../(auth)/actions";
import { leaveDays } from "@/lib/holidays";
import { balances } from "@/lib/leave";

/** M5: send a leave request to the line manager. */
export async function requestLeave(fd: FormData) {
  const ctx = await mutCtx();
  const back = str(fd, "back").startsWith("/") ? str(fd, "back") : "/me/leave";
  const form = "/me/leave/new";
  if (!ctx.employee) fail(form, "Your account isn’t linked to a staff record yet. Ask HR to link it.");
  const type = str(fd, "type");
  const start = date(fd, "start");
  const end = date(fd, "end");
  const reason = str(fd, "reason").slice(0, 500);
  const q = `type=${encodeURIComponent(type)}&start=${str(fd, "start")}&end=${str(fd, "end")}&reason=${encodeURIComponent(reason)}`;
  const bal = balances(ctx.company, ctx.employee).find((b) => b.key === type);
  if (!bal) fail(`${form}?${q}`, "Choose a type of leave.");
  if (!start || !end) fail(`${form}?${q}`, "Choose the first and last day.");
  if (end < start) fail(`${form}?${q}`, "The last day can’t be before the first day.");
  const { days } = leaveDays(start, end);
  if (days < 1) fail(`${form}?${q}`, "Those dates are all weekends or public holidays.");
  if (bal.paid && days > bal.left) fail(`${form}?${q}`, `You have ${bal.left} ${bal.name.toLowerCase()} day${bal.left === 1 ? "" : "s"} left, but this needs ${days}.`);
  const clash = await LeaveRequest.exists({ companyId: ctx.company._id, employeeId: ctx.employee._id, status: { $in: ["pending", "approved"] }, start: { $lte: end }, end: { $gte: start } });
  if (clash) fail(`${form}?${q}`, "You already have leave booked on some of these days.");
  await LeaveRequest.create({ companyId: ctx.company._id, employeeId: ctx.employee._id, type, start, end, days, reason: [reason, str(fd, "cover") ? `Cover: ${str(fd, "cover")}` : ""].filter(Boolean).join(" · ") });
  const managerId = ctx.employee.managerId ?? ctx.employee.mentorId;
  await notify(ctx.company._id, managerId, `${ctx.employee.name} asked for ${days} day${days === 1 ? "" : "s"} of ${bal.name.toLowerCase()}.`, "/approvals");
  await log(ctx, "Requested leave", `${days} days ${type}`);
  done(back, `Leave request sent. You’ll get a notification when it’s decided.`);
}

/** Cancel one of my own pending requests. */
export async function cancelLeave(fd: FormData) {
  const ctx = await mutCtx();
  const id = idOrNull(str(fd, "id"));
  const r = id && ctx.employee ? await LeaveRequest.findOne({ _id: id, companyId: ctx.company._id, employeeId: ctx.employee._id }) : null;
  if (!r) fail("/me/leave", "That request wasn’t found.");
  if (r.status !== "pending") fail("/me/leave", "Only requests that are still waiting can be cancelled.");
  r.status = "cancelled";
  await r.save();
  done("/me/leave", "Request cancelled.");
}

/** Tick or untick one of my tasks. */
export async function toggleTask(fd: FormData) {
  const ctx = await mutCtx();
  const id = idOrNull(str(fd, "id"));
  const t = id && ctx.employee ? await Task.findOne({ _id: id, companyId: ctx.company._id, employeeId: ctx.employee._id }) : null;
  const back = str(fd, "back").startsWith("/") ? str(fd, "back") : "/me/tasks";
  if (!t) fail(back, "That task wasn’t found.");
  t.done = !t.done;
  await t.save();
  done(back, t.done ? "Nice — task done." : "Task moved back to your list.");
}

export async function markAllRead() {
  const ctx = await mutCtx();
  if (ctx.employee) await Notification.updateMany({ companyId: ctx.company._id, employeeId: ctx.employee._id, read: false }, { $set: { read: true } });
  done("/notifications", "All notifications marked as read.");
}

/** Read and sign a document HR asked for (adds a signed copy to my documents and ticks the task). */
export async function signDocument(fd: FormData) {
  const ctx = await mutCtx();
  if (!ctx.employee) fail("/me/documents", "Your account isn’t linked to a staff record.");
  const title = str(fd, "title");
  const task = idOrNull(str(fd, "task"));
  if (str(fd, "agree") !== "on") fail("/me/documents", "Tick the box to confirm you have read it.");
  await Employee.updateOne({ _id: ctx.employee._id }, { $push: { documents: { name: `${title} (signed)`, kind: "Policy", size: "Signed online", uploadedAt: new Date() } } });
  if (task) await Task.updateOne({ _id: task, employeeId: ctx.employee._id }, { $set: { done: true } });
  await log(ctx, "Signed document", title);
  done("/me/documents", `${title} signed. A copy is in your documents.`);
}

/** Add a document to my file. Only the name and size are kept (files are not stored in this version). */
export async function uploadDocument(fd: FormData) {
  const ctx = await mutCtx();
  if (!ctx.employee) fail("/me/documents", "Your account isn’t linked to a staff record.");
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) fail("/me/documents", "Choose a file to upload.");
  if (file.size > 10 * 1024 * 1024) fail("/me/documents", "That file is over 10 MB. Try a smaller scan or photo.");
  const kind = str(fd, "kind") || "Other";
  await Employee.updateOne({ _id: ctx.employee._id }, { $push: { documents: { name: file.name, kind, size: `${Math.max(1, Math.round(file.size / 1024))} KB`, uploadedAt: new Date() } } });
  done("/me/documents", `${file.name} uploaded.`);
}

/** Update my contact details (pay details need HR). */
export async function updateMyDetails(fd: FormData) {
  const ctx = await mutCtx();
  if (!ctx.employee) fail("/me/profile", "Your account isn’t linked to a staff record.");
  const phone = str(fd, "phone").slice(0, 30);
  if (phone && !/^[+\d][\d\s()-]{6,}$/.test(phone)) fail("/me/profile/edit", "That phone number doesn’t look right.");
  await Employee.updateOne({ _id: ctx.employee._id }, { $set: { phone, address: str(fd, "address").slice(0, 200), emergencyContact: str(fd, "emergencyContact").slice(0, 120) } });
  done("/me/profile", "Your details are saved.");
}

/** Ask HR to change bank or pension details. */
export async function requestPayChange(fd: FormData) {
  const ctx = await mutCtx();
  if (!ctx.employee) fail("/me/profile", "Your account isn’t linked to a staff record.");
  const what = str(fd, "what").slice(0, 300);
  if (!what) fail("/me/profile", "Say what needs to change.");
  const hr = await User.find({ companyId: ctx.company._id, role: "hr", employeeId: { $ne: null } }).select("employeeId").lean();
  for (const h of hr) await notify(ctx.company._id, h.employeeId, `${ctx.employee.name} asked to change pay details: ${what}`, `/people/${ctx.employee._id}`);
  done("/me/profile", "Request sent to HR. They’ll check your ID before changing anything.");
}

/** Change my password. */
export async function changePassword(fd: FormData) {
  const ctx = await mutCtx();
  const user = await User.findById(ctx.user._id);
  if (!user) fail("/me/profile", "Account not found.");
  const pw = str(fd, "password");
  if (!(await verifyPassword(str(fd, "current"), user.passwordHash))) fail("/me/profile#security", "Your current password isn’t right.");
  const problem = await passwordProblem(pw);
  if (problem) fail("/me/profile#security", problem);
  if (pw !== str(fd, "confirm")) fail("/me/profile#security", "The two new passwords don’t match.");
  user.passwordHash = await hashPassword(pw);
  /* Sign out every other device, then keep this one signed in with the new session version. */
  user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  await user.save();
  await startSession({ ...ctx.session, sv: user.sessionVersion }, ctx.company.security?.sessionHours ?? 12);
  await log(ctx, "Changed password");
  done("/me/profile", "Password changed. You’ve been signed out on your other devices.");
}

export async function deleteNotification(fd: FormData) {
  const ctx = await mutCtx();
  const id = idOrNull(str(fd, "id"));
  if (id && ctx.employee) await Notification.deleteOne({ _id: oid(id), employeeId: ctx.employee._id });
  done("/notifications", "Notification removed.");
}
