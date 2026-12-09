"use server";

import { Employee, LeaveRequest, notify } from "@workforce/db";
import { date, done, fail, log, mutCtx, str } from "@/lib/actions";
import { idOrNull } from "@/lib/data";
import { leaveDays } from "@/lib/holidays";

/** HR records leave for someone (for example sick leave phoned in). It is saved as approved. */
export async function recordLeave(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "employeeId"));
  const start = date(fd, "start"), end = date(fd, "end");
  const type = str(fd, "type");
  const e = id ? await Employee.findOne({ _id: id, companyId: ctx.company._id }).select("name").lean() : null;
  if (!e) fail("/leave/record", "Choose a person.");
  if (!type) fail("/leave/record", "Choose a type of leave.");
  if (!start || !end || end < start) fail("/leave/record", "Check the first and last day.");
  const { days } = leaveDays(start, end);
  if (days < 1) fail("/leave/record", "Those dates are all weekends or public holidays.");
  await LeaveRequest.create({ companyId: ctx.company._id, employeeId: e._id, type, start, end, days, reason: str(fd, "reason").slice(0, 300), status: "approved", decidedBy: ctx.user.name, decidedAt: new Date() });
  await Employee.updateOne({ _id: e._id }, { $inc: { [`leaveTaken.${type}`]: days } });
  await notify(ctx.company._id, e._id, `HR recorded ${days} day${days === 1 ? "" : "s"} of ${type} leave for you.`, "/me/leave");
  await log(ctx, "Recorded leave", `${e.name} · ${days} days ${type}`);
  done("/leave?show=approved", `${days} day${days === 1 ? "" : "s"} of leave recorded for ${e.name}.`);
}
