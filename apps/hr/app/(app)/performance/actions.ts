// apps/hr/app/(app)/performance/actions.ts
"use server";

import { Certificate, Course, Employee, Goal, issueCertificate, notify, Review, ReviewCycle } from "@workforce/db";
import { date, done, fail, log, mutCtx, num, str, strs } from "@/lib/actions";
import { idOrNull } from "@/lib/data";
import { isStaffLike } from "@/lib/session";

const back = (fd: FormData, f: string) => (str(fd, "back").startsWith("/") ? str(fd, "back") : f);

/** H1: start a review cycle. Everyone in it gets a self-review and a manager review. */
export async function createCycle(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const name = str(fd, "name").slice(0, 80);
  const start = date(fd, "start"), end = date(fd, "end");
  if (name.length < 3) fail("/performance", "Give the cycle a name, e.g. “H1 2027 review”.");
  if (!start || !end || end <= start) fail("/performance", "Check the start and end dates.");
  const who = str(fd, "who");
  const filter: Record<string, unknown> = { companyId: ctx.company._id, status: { $ne: "exited" } };
  if (who === "staff") filter.staffType = { $nin: ["intern", "nysc", "apprentice", "casual"] };
  if (who === "interns") filter.staffType = { $in: ["intern", "nysc", "apprentice"] };
  if (who === "probation") filter.status = "probation";
  const people = await Employee.find(filter).select("_id managerId mentorId").lean();
  if (!people.length) fail("/performance", "No one matches that group.");
  const cycle = await ReviewCycle.create({ companyId: ctx.company._id, name, start, end, status: start > new Date() ? "planned" : "open" });
  const managers = new Map((await Employee.find({ _id: { $in: people.map((p) => p.managerId ?? p.mentorId).filter(Boolean) } }).select("name").lean()).map((m) => [String(m._id), m.name]));
  await Review.insertMany(people.flatMap((p) => [
    { companyId: ctx.company._id, cycleId: cycle._id, employeeId: p._id, kind: "self", reviewer: "Self" },
    { companyId: ctx.company._id, cycleId: cycle._id, employeeId: p._id, kind: "manager", reviewer: managers.get(String(p.managerId ?? p.mentorId)) ?? "HR" },
  ]));
  for (const p of people) await notify(ctx.company._id, p._id, `${name} has started. Please do your self-review.`, "/me/reviews");
  await log(ctx, "Started review cycle", name);
  done(`/performance?cycle=${cycle._id}`, `${name} started for ${people.length} people.`);
}

/** Remind everyone who hasn't started. */
export async function remindCycle(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  const cycle = id ? await ReviewCycle.findOne({ _id: id, companyId: ctx.company._id }).lean() : null;
  if (!cycle) fail("/performance", "That cycle wasn’t found.");
  const late = await Review.find({ cycleId: cycle._id, kind: "self", status: { $ne: "submitted" } }).select("employeeId").lean();
  for (const r of late) await notify(ctx.company._id, r.employeeId, `Reminder: your ${cycle.name} self-review is due.`, "/me/reviews");
  done(`/performance?cycle=${cycle._id}`, `Reminder sent to ${late.length} ${late.length === 1 ? "person" : "people"}.`);
}

export async function closeCycle(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  const c = id ? await ReviewCycle.findOneAndUpdate({ _id: id, companyId: ctx.company._id }, { $set: { status: "closed" } }, { new: true }) : null;
  if (!c) fail("/performance", "That cycle wasn’t found.");
  await log(ctx, "Closed review cycle", c.name ?? "");
  done(`/performance?cycle=${c._id}`, `${c.name} is closed.`);
}

/** H2: save or submit a review (self or manager). */
export async function saveReview(fd: FormData) {
  const ctx = await mutCtx();
  const id = idOrNull(str(fd, "id"));
  const r = id ? await Review.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!r) fail("/performance", "That review wasn’t found.");
  const here = `/performance/reviews/${id}`;
  const emp = await Employee.findById(r.employeeId).select("name managerId mentorId").lean();
  const mine = ctx.employee && String(ctx.employee._id) === String(r.employeeId);
  const isManager = ctx.employee && (String(emp?.managerId) === String(ctx.employee._id) || String(emp?.mentorId) === String(ctx.employee._id));
  if (r.kind === "self" && !mine) fail(here, "Only the person themselves can fill in a self-review.");
  if (r.kind === "manager" && !(isManager || ctx.role === "hr" || ctx.role === "owner")) fail(here, "Only their manager or HR can fill in this review.");
  if (r.status === "submitted") fail(here, "This review has already been submitted.");
  const ratings: Record<string, number> = {};
  for (const k of strs(fd, "key")) { const v = num(fd, `r:${k}`); if (v >= 1 && v <= 5) ratings[k] = v; }
  const submit = str(fd, "intent") === "submit";
  if (submit && Object.keys(ratings).length < strs(fd, "key").length) fail(here, "Give a rating for every goal and behaviour before submitting.");
  const vals = Object.values(ratings);
  r.set({ ratings, overall: vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : undefined, strengths: str(fd, "strengths").slice(0, 3000), improve: str(fd, "improve").slice(0, 3000), status: submit ? "submitted" : "draft", ...(submit ? { submittedAt: new Date() } : {}), ...(r.kind === "manager" && ctx.employee ? { reviewer: ctx.employee.name } : {}) });
  await r.save();
  if (submit && r.kind === "manager") await notify(ctx.company._id, r.employeeId, "Your manager has shared your review.", `/performance/reviews/${id}`);
  if (submit && r.kind === "self" && emp?.managerId) await notify(ctx.company._id, emp.managerId, `${emp.name} finished their self-review.`, "/performance");
  done(submit ? (mine ? "/me/reviews" : "/performance") : here, submit ? "Review submitted." : "Draft saved.");
}

/** H3: add a goal. */
export async function createGoal(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager", "employee", "intern"]);
  const title = str(fd, "title").slice(0, 160);
  const who = idOrNull(str(fd, "employeeId")) ?? ctx.employee?._id;
  if (!who) fail("/goals", "Choose who the goal is for.");
  if (title.length < 3) fail("/goals", "Describe the goal.");
  if (ctx.role === "manager" && ctx.employee && String(who) !== String(ctx.employee._id)) {
    const e = await Employee.findById(who).select("managerId").lean();
    if (String(e?.managerId) !== String(ctx.employee._id)) fail("/goals", "Managers can only set goals for their own team.");
  }
  if ((isStaffLike(ctx.role)) && String(who) !== String(ctx.employee?._id)) fail("/goals", "You can only add goals for yourself.");
  await Goal.create({ companyId: ctx.company._id, employeeId: who, title, due: date(fd, "due") });
  done(back(fd, "/goals"), "Goal added.");
}

export async function updateGoal(fd: FormData) {
  const ctx = await mutCtx();
  const id = idOrNull(str(fd, "id"));
  const g = id ? await Goal.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!g) fail("/goals", "That goal wasn’t found.");
  const progress = Math.max(0, Math.min(100, num(fd, "progress")));
  const status = str(fd, "status");
  g.progress = progress;
  g.status = (progress >= 100 ? "done" : ["on_track", "at_risk", "done"].includes(status) ? status : g.status) as "on_track";
  await g.save();
  done(back(fd, "/goals"), "Goal updated.");
}

/** H4: add a course to the catalogue. */
export async function createCourse(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const title = str(fd, "title").slice(0, 140);
  if (title.length < 3) fail("/training", "Give the course a title.");
  const c = await Course.create({ companyId: ctx.company._id, title, category: str(fd, "category") || "Skills", hours: num(fd, "hours") || undefined, mandatory: str(fd, "mandatory") === "on", date: date(fd, "date"), trainer: str(fd, "trainer").slice(0, 120) });
  await log(ctx, "Added course", title);
  done(`/training/${c._id}`, `${title} added. Now enrol people.`);
}

/** H5: enrol people (or everyone) on a course. */
export async function enrol(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const id = idOrNull(str(fd, "id"));
  const c = id ? await Course.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!c) fail("/training", "That course wasn’t found.");
  const ids = str(fd, "everyone") === "on" ? (await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).select("_id").lean()).map((e) => e._id) : strs(fd, "people").map(idOrNull).filter((x) => x !== null);
  let added = 0;
  for (const e of ids) {
    if (c.enrolled.some((x) => String(x.employeeId) === String(e))) continue;
    c.enrolled.push({ employeeId: e, status: "enrolled" });
    await notify(ctx.company._id, e, `You’ve been enrolled on ${c.title}.`, "/me/training");
    added++;
  }
  await c.save();
  done(`/training/${c._id}`, `${added} ${added === 1 ? "person" : "people"} enrolled.`);
}

/** Mark someone as finished; optionally issue their certificate. Staff can mark their own online course as started. */
export async function setProgress(fd: FormData) {
  const ctx = await mutCtx();
  const id = idOrNull(str(fd, "id")), who = idOrNull(str(fd, "employeeId")) ?? ctx.employee?._id;
  const c = id ? await Course.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!c || !who) fail("/training", "That course wasn’t found.");
  const self = String(who) === String(ctx.employee?._id);
  if (!self && !["owner", "hr", "manager"].includes(ctx.role)) fail(`/training/${id}`, "Only HR or a manager can update someone else’s training.");
  const status = str(fd, "status");
  const row = c.enrolled.find((x) => String(x.employeeId) === String(who));
  if (!row) fail(`/training/${id}`, "They aren’t enrolled on this course.");
  if (status === "completed" && self && !["owner", "hr"].includes(ctx.role)) fail(`/training/${id}`, "HR marks courses as completed after the assessment.");
  row.status = status === "completed" ? "completed" : "in_progress";
  if (status === "completed") row.completedAt = new Date();
  await c.save();
  let msg = status === "completed" ? "Marked as completed." : "Course started.";
  if (status === "completed" && str(fd, "certificate") === "on") {
    const e = await Employee.findById(who).select("name").lean();
    const cert = await issueCertificate({ companyId: ctx.company._id, employeeId: who, recipientName: e?.name ?? "", title: c.title, detail: [c.hours ? `${c.hours} hours` : "", new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })].filter(Boolean).join(" · "), kind: "training" });
    await notify(ctx.company._id, who, `Your certificate for ${c.title} is ready.`, `/certificates/${cert._id}`);
    msg += ` Certificate ${cert.number} issued.`;
  }
  done(back(fd, `/training/${c._id}`), msg);
}

/** M7: issue a certificate to anyone (staff, intern or an outside trainee). */
export async function issueCert(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const emp = idOrNull(str(fd, "employeeId"));
  const e = emp ? await Employee.findOne({ _id: emp, companyId: ctx.company._id }).select("name").lean() : null;
  const name = e?.name ?? str(fd, "recipientName").slice(0, 120);
  const title = str(fd, "title").slice(0, 160);
  if (name.length < 2) fail("/certificates/new", "Choose a person or type the recipient’s name.");
  if (title.length < 3) fail("/certificates/new", "Enter what the certificate is for.");
  const kind = str(fd, "kind") === "internship" ? "internship" : "training";
  const cert = await issueCertificate({ companyId: ctx.company._id, employeeId: e?._id, recipientName: name, title, detail: str(fd, "detail").slice(0, 200), kind });
  if (e) await notify(ctx.company._id, e._id, `You’ve been given a certificate: ${title}.`, `/certificates/${cert._id}`);
  await log(ctx, "Issued certificate", `${cert.number} · ${name}`);
  done(`/certificates/${cert._id}`, `Certificate ${cert.number} issued to ${name}.`);
}

export async function revokeCert(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  const c = id ? await Certificate.findOneAndUpdate({ _id: id, companyId: ctx.company._id }, { $set: { revoked: true } }, { new: true }) : null;
  if (!c) fail("/certificates", "That certificate wasn’t found.");
  await log(ctx, "Revoked certificate", c.number);
  done(`/certificates/${c._id}`, `${c.number} revoked. The public check now shows it as revoked.`);
}
