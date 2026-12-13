// apps/hr/app/(app)/hiring/actions.ts
"use server";

import { Application, Employee, Interview, Job, JOB_STAGES, nextStaffNo, notify, Offer, STAFF_TYPES, type StaffType } from "@workforce/db";
import { bool, date, done, EMAIL_RE, fail, log, mutCtx, num, str, strs } from "@/lib/actions";
import { idOrNull, staffPrefix } from "@/lib/data";
import { calendarInvite, fromAddress, lagosDateTime } from "@workforce/email";
import { companyEmail, emailOffer, firstName } from "@/lib/emails";

const go = (fd: FormData, fallback: string) => {
  const b = str(fd, "back");
  return b.startsWith("/") && !b.startsWith("//") ? b : fallback;
};
const money = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

/** F2: create or update a job posting. "Publish" opens it on the careers page. */
export async function saveJob(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  const here = id ? `/hiring/jobs/${id}/edit` : "/hiring/jobs/new";
  const title = str(fd, "title").slice(0, 120);
  const staffType = str(fd, "staffType") as StaffType;
  if (title.length < 3) fail(here, "Give the job a title.");
  if (!(STAFF_TYPES as readonly string[]).includes(staffType)) fail(here, "Choose a staff type.");
  const from = num(fd, "payFrom"), to = num(fd, "payTo");
  if (from && to && to < from) fail(here, "“Pay to” can’t be less than “Pay from”.");
  const questions = strs(fd, "q").slice(0, 10).map((text, i) => ({ text: text.slice(0, 200), kind: strs(fd, "qkind")[i] || "text" }));
  const publish = str(fd, "intent") === "publish";
  const data = {
    title, staffType, department: str(fd, "department"), location: str(fd, "location"), places: Math.max(1, Math.min(200, num(fd, "places") || 1)),
    closesAt: date(fd, "closesAt"), salaryRange: from || to ? `${money(from)}–${money(to || from)} a month` : "",
    description: str(fd, "description").slice(0, 5000), requirements: str(fd, "requirements").split(/\r?\n/).map((r) => r.replace(/^[-•*]\s*/, "").trim()).filter(Boolean).slice(0, 20),
    isInternship: ["intern", "nysc"].includes(staffType), questions, hiringManagerId: idOrNull(str(fd, "hiringManagerId")) ?? undefined, internalFirst: bool(fd, "internalFirst"),
  };
  let job;
  if (id) {
    job = await Job.findOneAndUpdate({ _id: id, companyId: ctx.company._id }, { $set: { ...data, ...(publish ? { status: "open" } : {}) } }, { new: true });
    if (!job) fail("/hiring/jobs", "That job wasn’t found.");
  } else {
    job = await Job.create({ ...data, companyId: ctx.company._id, status: publish ? "open" : "draft" });
  }
  await log(ctx, publish ? "Published job" : "Saved job", title);
  done(publish ? "/hiring/jobs" : `/hiring/jobs/${job._id}/edit`, publish ? `${title} is open on your careers page.` : "Draft saved.");
}

/** Pause, close or reopen a job. */
export async function setJobStatus(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  const status = str(fd, "status");
  if (!id || !["open", "closed", "draft"].includes(status)) fail("/hiring/jobs", "That change isn’t allowed.");
  const job = await Job.findOneAndUpdate({ _id: id, companyId: ctx.company._id }, { $set: { status } }, { new: true });
  if (!job) fail("/hiring/jobs", "That job wasn’t found.");
  await log(ctx, `Job ${status}`, job.title);
  done(go(fd, "/hiring/jobs"), status === "open" ? `${job.title} is open again.` : status === "closed" ? `${job.title} is closed. Applicants can no longer apply.` : `${job.title} is paused.`);
}

/** M3: add a candidate who didn't apply through the careers page. */
export async function addCandidate(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const jobId = idOrNull(str(fd, "jobId"));
  const name = str(fd, "name").slice(0, 120), email = str(fd, "email").toLowerCase();
  const back = `/hiring/candidates/new?job=${jobId ?? ""}`;
  if (name.length < 2) fail(back, "Enter the candidate’s full name.");
  if (!EMAIL_RE.test(email)) fail(back, "Enter a valid email address.");
  const job = jobId ? await Job.findOne({ _id: jobId, companyId: ctx.company._id }).lean() : null;
  if (!job) fail(back, "Choose the job.");
  const stage = (JOB_STAGES as readonly string[]).includes(str(fd, "stage")) ? str(fd, "stage") : "applied";
  const source = str(fd, "source") || "Added by HR";
  const ref = str(fd, "referredBy");
  const cv = fd.get("cv");
  await Application.create({
    companyId: ctx.company._id, jobId: job._id, name, email, phone: str(fd, "phone").slice(0, 30), stage, source: ref ? `${source} · ${ref}` : source,
    cvName: cv instanceof File && cv.size ? cv.name : "", isInternship: !!job.isInternship,
  });
  await log(ctx, "Added candidate", `${name} · ${job.title}`);
  done(`/hiring/pipeline?job=${job._id}`, `${name} added to ${job.title}.`);
}

/** M4: move a candidate to another stage, optionally booking an interview. */
export async function moveCandidate(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const id = idOrNull(str(fd, "id"));
  const stage = str(fd, "stage");
  const a = id ? await Application.findOne({ _id: id, companyId: ctx.company._id }) : null;
  const back = go(fd, a ? `/hiring/pipeline?job=${a.jobId}` : "/hiring/pipeline");
  if (!a) fail(back, "That candidate wasn’t found.");
  if (!(JOB_STAGES as readonly string[]).includes(stage)) fail(back, "Choose a stage.");
  a.stage = stage;
  await a.save();
  let extra = "";
  if (stage === "interview" && str(fd, "date")) {
    const at = new Date(`${str(fd, "date")}T${str(fd, "time") || "10:00"}:00+01:00`);
    if (Number.isNaN(at.getTime())) fail(back, "Check the interview date and time.");
    const panel = strs(fd, "panel").map(idOrNull).filter((x) => x !== null);
    const iv = await Interview.create({ companyId: ctx.company._id, applicationId: a._id, at, kind: str(fd, "format") || "Panel interview", place: str(fd, "place") || str(fd, "format") || "Office", panel });
    // Email the candidate with a calendar invite (design P4)
    const job = await Job.findById(a.jobId).select("title").lean();
    const names = (await Employee.find({ _id: { $in: panel } }).select("name").lean()).map((p) => p.name).join(", ");
    const role = job?.title ?? "the role";
    const org = ctx.company.email && EMAIL_RE.test(ctx.company.email) ? ctx.company.email : fromAddress().address;
    const ics = calendarInvite({ uid: `interview-${iv._id}@workforcesuite`, start: at, minutes: 45, title: `Interview: ${role} at ${ctx.company.name}`, location: iv.place, description: `Interview for ${role}. Reply to the email to change the time.`, organizer: { name: ctx.company.name, email: org }, attendee: { name: a.name, email: a.email } });
    const r = await companyEmail(ctx.company, a.email, "interview", { first: firstName(a.name), role, when: lagosDateTime(at), where: iv.place, panel: names, length: "About 45 minutes" }, { now: true, ics, dedupeKey: `interview:${iv._id}` });
    if (r.sent || r.logged) extra = " The candidate has been emailed an invite.";
    for (const p of panel) await notify(ctx.company._id, p, `You’re on the interview panel for ${a.name} on ${at.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" })}.`, "/hiring/interviews");
    extra = ` Interview booked.${extra}`;
  }
  await log(ctx, `Moved candidate to ${stage}`, a.name);
  done(back, `${a.name} moved to ${stage === "rejected" ? "not this time" : stage}.${extra}`);
}

/** Add a note (and optional 1–5 rating) to a candidate. */
export async function addNote(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const id = idOrNull(str(fd, "id"));
  const text = str(fd, "text").slice(0, 2000);
  if (!id || !text) fail(`/hiring/candidates/${id ?? ""}`, "Write a note first.");
  const rating = Math.max(0, Math.min(5, num(fd, "rating")));
  await Application.updateOne({ _id: id, companyId: ctx.company._id }, { $push: { notes: { by: ctx.employee?.name ?? ctx.user.name, text, rating: rating || undefined, at: new Date() } } });
  done(`/hiring/candidates/${id}`, "Note added.");
}

/** F6: save my scorecard for an interview. */
export async function submitScorecard(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const id = idOrNull(str(fd, "id"));
  const iv = id ? await Interview.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!iv) fail("/hiring/interviews", "That interview wasn’t found.");
  const criteria = strs(fd, "criterion");
  const ratings: Record<string, number> = {};
  for (const c of criteria) { const v = num(fd, `r:${c}`); if (v >= 1 && v <= 5) ratings[c] = v; }
  if (Object.keys(ratings).length < criteria.length) fail(`/hiring/interviews/${id}`, "Rate every area from 1 to 5.");
  const vals = Object.values(ratings);
  const average = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  const by = ctx.employee?.name ?? ctx.user.name;
  const card = { by, byId: ctx.employee?._id, ratings, average, recommendation: str(fd, "recommendation"), notes: str(fd, "notes").slice(0, 3000), at: new Date() };
  const i = iv.scorecards.findIndex((s) => s.by === by);
  if (i >= 0) iv.scorecards.splice(i, 1, card as never); else iv.scorecards.push(card as never);
  await iv.save();
  await log(ctx, "Submitted scorecard", String(iv.applicationId));
  done(`/hiring/interviews/${id}`, `Scorecard saved. Your average: ${average}.`);
}

/** Make an offer (a draft that the owner signs off in Approvals). */
export async function createOffer(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const appId = idOrNull(str(fd, "applicationId"));
  const a = appId ? await Application.findOne({ _id: appId, companyId: ctx.company._id }) : null;
  if (!a) fail("/hiring/offers", "Choose a candidate.");
  const salary = num(fd, "salary");
  if (salary <= 0) fail(`/hiring/candidates/${appId}`, "Enter the monthly pay.");
  const startDate = date(fd, "startDate");
  const o = await Offer.findOneAndUpdate(
    { companyId: ctx.company._id, applicationId: a._id, status: "draft" },
    { $set: { salary, startDate, probationMonths: num(fd, "probationMonths") || 3, respondBy: date(fd, "respondBy"), preparedBy: ctx.user.name } },
    { upsert: true, new: true },
  );
  a.stage = "offer";
  await a.save();
  // The owner sends it, unless the owner made it.
  if (ctx.role === "owner") { o.status = "sent"; o.sentAt = new Date(); await o.save(); await emailOffer(ctx.company, o, a); }
  await log(ctx, "Prepared offer", a.name);
  done(`/hiring/offers?sel=${o._id}`, ctx.role === "owner" ? `Offer sent to ${a.name}.` : `Offer for ${a.name} is waiting for the owner’s sign-off.`);
}

/** Record the candidate's answer. Accepting adds them as a new starter. */
export async function answerOffer(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  const o = id ? await Offer.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!o) fail("/hiring/offers", "That offer wasn’t found.");
  if (o.status !== "sent") fail(`/hiring/offers?sel=${id}`, "Only a sent offer can be accepted or declined.");
  const a = await Application.findById(o.applicationId);
  if (!a) fail("/hiring/offers", "The candidate wasn’t found.");
  if (str(fd, "answer") !== "accepted") {
    o.status = "declined"; await o.save();
    a.stage = "rejected"; await a.save();
    done(`/hiring/offers?sel=${id}`, `${a.name} declined the offer.`);
  }
  const job = a.jobId ? await Job.findById(a.jobId).lean() : null;
  const prefix = await staffPrefix(ctx.company._id, ctx.company.initials);
  const emp = await Employee.create({
    companyId: ctx.company._id, staffNo: await nextStaffNo(ctx.company._id, prefix), name: a.name, email: a.email, phone: a.phone,
    staffType: job?.staffType ?? "full_time", jobTitle: job?.title?.replace(/\s+—.*$/, "") ?? "", department: job?.department ?? "", location: job?.location || "Lagos HQ",
    managerId: job?.hiringManagerId, startDate: o.startDate ?? new Date(), monthlyGross: o.salary ?? 0, status: (job?.staffType ?? "full_time") === "full_time" ? "probation" : "active",
  });
  o.status = "accepted"; o.employeeId = emp._id; await o.save();
  a.stage = "hired"; await a.save();
  await log(ctx, "Offer accepted", a.name);
  done(`/people/${emp._id}`, `${a.name} accepted and has been added as a new starter (${emp.staffNo}).`);
}
