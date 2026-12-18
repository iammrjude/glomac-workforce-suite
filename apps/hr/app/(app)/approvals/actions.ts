// apps/hr/app/(app)/approvals/actions.ts
"use server";

import { advancePayrollRun, canSendBackPayroll, payrollStepRule, Application, Attendance, Employee, Job, LeaveRequest, notify, Offer, oid, PayrollRun, syncTimesheet, Timesheet, weekStartOf } from "@workforce/db";
import { done, fail, log, mutCtx, str } from "@/lib/actions";
import { idOrNull, lagosDay, teamIds } from "@/lib/data";
import { payrollActor } from "@/lib/payroll-actor";
import { lagosDate } from "@workforce/email";
import { companyEmail, emailOffer, firstName, hrLink } from "@/lib/emails";

const back = (fd: FormData, fallback: string) => {
  const b = str(fd, "back");
  return b.startsWith("/") && !b.startsWith("//") ? b : fallback;
};

/** Approve or decline a leave request. Managers may only decide for their own team. */
export async function decideLeave(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const to = back(fd, "/leave");
  const id = idOrNull(str(fd, "id"));
  const decision = str(fd, "decision") === "approve" ? "approved" : "rejected";
  if (!id) fail(to, "That request wasn’t found.");
  const req = await LeaveRequest.findOne({ _id: id, companyId: ctx.company._id });
  if (!req) fail(to, "That request wasn’t found.");
  if (req.status !== "pending") fail(to, "Someone has already decided this request.");
  const emp = await Employee.findById(req.employeeId).select("name email managerId leaveTaken staffType").lean();
  if (ctx.role === "manager" && String(emp?.managerId) !== String(ctx.employee?._id)) fail(to, "Only this person’s manager or HR can decide.");
  req.status = decision;
  req.decidedBy = ctx.user.name;
  req.decidedAt = new Date();
  req.comment = str(fd, "comment");
  await req.save();
  if (decision === "approved") {
    await Employee.updateOne({ _id: req.employeeId }, { $inc: { [`leaveTaken.${req.type}`]: req.days } });
  }
  // Email them too (design P3). Also when it isn't approved, so they aren't left waiting.
  const lt = (ctx.company.leaveTypes ?? []).find((t) => t.key === req.type);
  const pick = (m: unknown, k: string) => Number((m instanceof Map ? m.get(k) : (m as Record<string, number> | undefined)?.[k]) ?? NaN);
  const taken = (pick(emp?.leaveTaken, req.type) || 0) + (decision === "approved" ? req.days : 0);
  const allowed = req.type === "annual" ? (pick(ctx.company.leaveByType, String(emp?.staffType)) || lt?.days || 0) : lt?.days ?? 0;
  const typeName = (lt?.name ?? `${req.type} leave`).toLowerCase();
  const dates = `${lagosDate(req.start)} – ${lagosDate(req.end)}`;
  await companyEmail(ctx.company, emp?.email, decision === "approved" ? "leave" : "leave_declined", {
    first: firstName(emp?.name), by: ctx.user.name, type: typeName, dates, days: String(req.days), comment: req.comment ?? "",
    left: allowed ? `You have ${Math.max(0, allowed - taken)} day${allowed - taken === 1 ? "" : "s"} of ${typeName} left this year.` : "",
    link: hrLink("/me/leave"),
  }, { now: true, dedupeKey: `leave:${req._id}:${decision}` });
  await notify(ctx.company._id, req.employeeId, `Your ${req.type} leave (${req.days} day${req.days === 1 ? "" : "s"}) was ${decision === "approved" ? "approved" : "declined"} by ${ctx.user.name}.`, "/me/leave");
  await log(ctx, `${decision === "approved" ? "Approved" : "Declined"} leave`, emp?.name ?? "");
  done(to, decision === "approved" ? `Leave approved. ${emp?.name ?? "They"} has been told.` : `Leave declined. ${emp?.name ?? "They"} has been told.`);
}

/** Move payroll to the next step (HR check → Finance → Owner → Paid). */
export async function advancePayroll(fd: FormData) {
  const ctx = await mutCtx();
  const to = back(fd, "/payroll");
  const run = await PayrollRun.findOne({ _id: idOrNull(str(fd, "run")), companyId: ctx.company._id }).lean();
  if (!run) fail(to, "That payroll run wasn’t found.");
  /* Who may do this step: see packages/db/src/payroll-rules.ts */
  const rule = payrollStepRule(run.status, await payrollActor(ctx, run.preparedById));
  if (!rule.can) fail(to, rule.reason ?? rule.waiting ?? "You can’t do this step.");
  if (run.status === "owner_approved") fail(`/payroll/${run.period}`, "Enter the bank reference on the payroll page to mark it paid.");
  try {
    const by = rule.forFinance ? `${ctx.user.name} (for Finance: no Finance Officer)` : ctx.user.name;
    const r = await advancePayrollRun(ctx.company._id, String(run._id), by, str(fd, "comment"));
    done(to, r.status === "owner_approved" ? "Final approval given. The HR Officer can now pay it." : "Payroll checked and moved to the next step.");
  } catch (e) {
    if (e instanceof Error && !("digest" in e)) fail(to, e.message);
    throw e;
  }
}

/** Owner sign-off: send an offer letter. */
export async function approveOffer(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const to = back(fd, "/hiring/offers");
  const id = idOrNull(str(fd, "id"));
  const offer = id ? await Offer.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!offer) fail(to, "That offer wasn’t found.");
  offer.status = "sent";
  offer.sentAt = new Date();
  await offer.save();
  const app = await Application.findById(offer.applicationId).select("name email jobId").lean();
  await Application.updateOne({ _id: offer.applicationId }, { $set: { stage: "offer" } });
  await emailOffer(ctx.company, offer, app);
  await log(ctx, "Approved and sent offer", app?.name ?? "");
  done(to, `Offer sent to ${app?.name ?? "the candidate"}.`);
}

/** Owner sign-off: open a drafted job so it shows on the careers page. */
export async function approveJob(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const to = back(fd, "/hiring/jobs");
  const id = idOrNull(str(fd, "id"));
  const job = id ? await Job.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!job) fail(to, "That job wasn’t found.");
  job.status = "open";
  await job.save();
  await log(ctx, "Approved new role", job.title);
  done(to, `${job.title} is now open on your careers page.`);
}

/** Approve or send back a timesheet. */
export async function decideTimesheet(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const to = back(fd, "/timesheets");
  const id = idOrNull(str(fd, "id"));
  const ts = id ? await Timesheet.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!ts) fail(to, "That timesheet wasn’t found.");
  if (ctx.role === "manager") {
    const team = await teamIds(ctx);
    if (team && !team.some((t) => String(t) === String(ts.employeeId))) fail(to, "Only this person’s manager or HR can approve.");
  }
  if (ts.status !== "submitted") fail(to, ts.status === "approved" ? "This timesheet is already approved." : "This week isn’t over yet.");
  if (str(fd, "decision") === "approve" && ts.entries.some((e) => e.noClockOut)) fail(to, "Fix the missing clock-out first, then approve.");
  ts.status = str(fd, "decision") === "approve" ? "approved" : "rejected";
  ts.decidedBy = ctx.user.name;
  await ts.save();
  await notify(ctx.company._id, ts.employeeId, `Your timesheet for the week of ${ts.weekStart} was ${ts.status === "approved" ? "approved" : "sent back"}.`, "/timesheets");
  done(to, ts.status === "approved" ? "Timesheet approved." : "Timesheet sent back.");
}

export async function approveAllTimesheets(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const to = back(fd, "/timesheets");
  const ids = String(fd.get("ids") ?? "").split(",").map(idOrNull).filter((x) => x !== null).map((x) => oid(x));
  const team = await teamIds(ctx);
  const base = { _id: { $in: ids }, companyId: ctx.company._id, status: "submitted" as const, ...(team ? { employeeId: { $in: team } } : {}) };
  const r = await Timesheet.updateMany({ ...base, "entries.noClockOut": { $ne: true } }, { $set: { status: "approved", decidedBy: ctx.user.name } });
  const left = await Timesheet.countDocuments({ ...base, "entries.noClockOut": true });
  done(to, `${r.modifiedCount} timesheet${r.modifiedCount === 1 ? "" : "s"} approved.${left ? ` ${left} still ${left === 1 ? "has" : "have"} a missing clock-out: fix ${left === 1 ? "it" : "them"} first.` : ""}`);
}

/**
 * Fix a day: set or correct someone's clock-out time, then rebuild their timesheet.
 * Only the clock-out can change, never the clock-in. Every change records who made it.
 */
export async function fixClockOut(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const to = back(fd, "/timesheets");
  const eid = idOrNull(str(fd, "employee"));
  const date = str(fd, "date"), time = str(fd, "time");
  if (!eid || !/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(to, "Choose the day to fix.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) fail(to, "Enter the time they left, like 17:00.");
  const team = await teamIds(ctx);
  if (team && !team.some((t) => String(t) === String(eid))) fail(to, "Only this person’s manager or HR can fix their hours.");
  const day = await Attendance.findOne({ companyId: ctx.company._id, employeeId: eid, date });
  if (!day?.clockIn) fail(to, "They didn’t clock in that day, so there’s nothing to fix.");
  const sheet = await Timesheet.findOne({ companyId: ctx.company._id, employeeId: eid, weekStart: weekStartOf(date) }).select("status").lean();
  if (sheet?.status === "approved") fail(to, "That week is already approved, so its hours are locked.");
  /* Lagos is UTC+1 all year. */
  const out = new Date(`${date}T${time}:00+01:00`);
  if (+out <= +day.clockIn) fail(to, `The clock-out must be after they clocked in (${tm(day.clockIn)}).`);
  if (+out > Date.now()) fail(to, "That time hasn’t happened yet.");
  day.clockOut = out;
  day.editedBy = ctx.user.name;
  day.editedAt = new Date();
  await day.save();
  await syncTimesheet(ctx.company._id, eid, date, lagosDay());
  const weekday = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  await notify(ctx.company._id, eid, `${ctx.user.name} set your clock-out on ${weekday} to ${tm(out)}.`, "/me/clock");
  await log(ctx, "Fixed a clock-out", `${weekday} ${date} → ${tm(out)}`);
  done(to, `Clock-out on ${weekday} set to ${tm(out)}.`);
}

const tm = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });

/** Send a payroll run back to the preparer with a comment. */
export async function sendBackPayroll(fd: FormData) {
  const ctx = await mutCtx();
  const to = back(fd, "/approvals");
  const id = idOrNull(str(fd, "run"));
  const run = id ? await PayrollRun.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!run) fail(to, "That payroll run wasn’t found.");
  if (run.status === "paid") fail(to, "This payroll has already been paid.");
  if (!canSendBackPayroll(run.status, await payrollActor(ctx, run.preparedById))) fail(to, "You can’t send this payroll back.");
  run.status = "draft";
  run.history.push({ step: `sent back${str(fd, "comment") ? `: ${str(fd, "comment")}` : ""}`, by: ctx.user.name, at: new Date() });
  await run.save();
  await log(ctx, "Sent payroll back", run.period);
  done(to, "Payroll sent back to the preparer with your comment.");
}
