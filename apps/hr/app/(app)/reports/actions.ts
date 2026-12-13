// apps/hr/app/(app)/reports/actions.ts
"use server";

import { Company, User } from "@workforce/db";
import { describeSchedule, nextReportRun, type Frequency } from "@workforce/email";
import { done, fail, mutCtx, num, str, strs } from "@/lib/actions";
import { idOrNull } from "@/lib/data";

/** Save the current report settings under a name. Saving over a report keeps its email schedule. */
export async function saveReport(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const name = str(fd, "name").slice(0, 60), query = str(fd, "query").slice(0, 600);
  if (!name) fail(`/reports?${query}`, "Give the report a name.");
  if (!/^[\w%=&.+-]*$/.test(query)) fail("/reports", "That report can’t be saved.");
  const all = ctx.company.savedReports ?? [];
  const same = all.find((r) => r.name === name);
  const list = all.filter((r) => r.name !== name).map((r) => ({ name: r.name, query: r.query, by: r.by, at: r.at, schedule: r.schedule }));
  await Company.updateOne({ _id: ctx.company._id }, { $set: { savedReports: [{ name, query, by: ctx.user.name, at: new Date(), schedule: same?.schedule }, ...list].slice(0, 30) } });
  done(`/reports?${query}`, `Saved “${name}”.`);
}

export async function deleteReport(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const name = str(fd, "name");
  await Company.updateOne({ _id: ctx.company._id }, { $pull: { savedReports: { name } } });
  done("/reports", "Report removed.");
}

/**
 * I7: email a saved report weekly or monthly. Only owners and HR can schedule, and only owners and HR
 * can receive it. The email holds a sign-in link, never the figures (staff data stays in the app).
 */
export async function scheduleReport(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const name = str(fd, "name");
  const report = (ctx.company.savedReports ?? []).find((r) => r.name === name);
  if (!report) fail("/reports", "That saved report wasn’t found.");
  const here = `/reports?${report.query}&schedule=${encodeURIComponent(name)}`;
  const frequency = (["none", "weekly", "monthly"].includes(str(fd, "frequency")) ? str(fd, "frequency") : "none") as Frequency;
  const day = Math.floor(num(fd, frequency === "weekly" ? "weekday" : "monthday"));
  if (frequency === "weekly" && !(day >= 0 && day <= 6)) fail(here, "Choose a day of the week.");
  if (frequency === "monthly" && !(day >= 1 && day <= 28)) fail(here, "Choose a day from 1 to 28.");
  const wanted = strs(fd, "to").map(idOrNull).filter((x) => x !== null);
  const allowed = await User.find({ _id: { $in: wanted }, companyId: ctx.company._id, role: { $in: ["owner", "hr"] }, status: "active" }).select("_id").lean();
  if (frequency !== "none" && !allowed.length) fail(here, "Choose at least one person to email it to.");
  const schedule = frequency === "none"
    ? { frequency: "none", day: 1, recipients: [] }
    : { frequency, day, recipients: allowed.map((u) => u._id), nextRunAt: nextReportRun(frequency, day, new Date()), lastRunAt: report.schedule?.lastRunAt };
  await Company.updateOne({ _id: ctx.company._id, "savedReports.name": name }, { $set: { "savedReports.$.schedule": schedule } });
  done(`/reports?${report.query}`, frequency === "none" ? `“${name}” is no longer emailed.` : `“${name}”: ${describeSchedule(frequency, day).toLowerCase()} at 6 am to ${allowed.length} ${allowed.length === 1 ? "person" : "people"}.`);
}
