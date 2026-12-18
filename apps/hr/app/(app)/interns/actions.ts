// apps/hr/app/(app)/interns/actions.ts
"use server";

import { Application, Cohort, Employee, INTERN_STAGES, issueCertificate, Logbook, nextStaffNo, notify, SUPERVISOR_DAYS_AFTER, User } from "@workforce/db";
import { randomToken } from "@workforce/db/auth";
import { date, done, fail, log, mutCtx, num, str, strs } from "@/lib/actions";
import { idOrNull, staffPrefix, weekOf } from "@/lib/data";
import { lagosDate, naira, urls } from "@workforce/email";
import { companyEmail, firstName, hrLink } from "@/lib/emails";

const back = (fd: FormData, f: string) => (str(fd, "back").startsWith("/") ? str(fd, "back") : f);
const HR = ["owner", "hr"] as const;

/** I1: a new cohort (SIWES, NYSC, graduate trainees or apprentices). */
export async function createCohort(fd: FormData) {
  const ctx = await mutCtx([...HR]);
  const name = str(fd, "name").slice(0, 80);
  const start = date(fd, "start"), end = date(fd, "end");
  const kind = str(fd, "kind");
  if (name.length < 3) fail("/interns", "Give the cohort a name.");
  if (!start || !end || end <= start) fail("/interns", "Check the start and end dates.");
  if (!["siwes", "nysc", "graduate", "apprentice"].includes(kind)) fail("/interns", "Choose a programme type.");
  const weeks = Math.max(1, Math.round((end.getTime() - start.getTime()) / (7 * 864e5)));
  await Cohort.create({ companyId: ctx.company._id, name, kind: kind as "siwes", start, end, weeks, status: start > new Date() ? "planned" : "active" });
  await log(ctx, "Created cohort", name);
  done("/interns", `${name} created.`);
}

/** Intern: write or update one day in this week's logbook. */
export async function saveLogDay(fd: FormData) {
  const ctx = await mutCtx(["intern", "employee"]);
  if (!ctx.employee) fail("/me/logbook", "Your account isn’t linked to a staff record.");
  const day = date(fd, "day");
  const text = str(fd, "text").slice(0, 1500);
  const hours = Math.max(0, Math.min(16, num(fd, "hours")));
  if (!day) fail("/me/logbook", "Choose the day.");
  if (text.length < 5) fail("/me/logbook", "Write a few words about what you did.");
  const week = Math.max(1, weekOf(ctx.employee.startDate, day));
  const book = (await Logbook.findOne({ companyId: ctx.company._id, employeeId: ctx.employee._id, week })) ?? new Logbook({ companyId: ctx.company._id, employeeId: ctx.employee._id, week, weekStart: new Date(new Date(ctx.employee.startDate ?? day).getTime() + (week - 1) * 7 * 864e5) });
  if (book.submittedAt) fail(`/me/logbook?week=${week}`, "This week has been sent for signing, so it can’t be changed.");
  const key = day.toISOString().slice(0, 10);
  const i = book.days.findIndex((d) => d.date && new Date(d.date).toISOString().slice(0, 10) === key);
  if (i >= 0) book.days.splice(i, 1, { date: day, text, hours }); else book.days.push({ date: day, text, hours });
  book.days.sort((a, b) => new Date(a.date ?? 0).getTime() - new Date(b.date ?? 0).getTime());
  await book.save();
  done(`/me/logbook?week=${week}`, "Saved to your logbook.");
}

/** Intern: send the week to the mentor. */
export async function submitWeek(fd: FormData) {
  const ctx = await mutCtx(["intern", "employee"]);
  const week = num(fd, "week");
  const book = ctx.employee ? await Logbook.findOne({ companyId: ctx.company._id, employeeId: ctx.employee._id, week }) : null;
  if (!book || !book.days.length) fail(`/me/logbook?week=${week}`, "Add at least one day before sending the week.");
  book.submittedAt = new Date();
  await book.save();
  await notify(ctx.company._id, ctx.employee!.mentorId ?? ctx.employee!.managerId, `${ctx.employee!.name} sent logbook week ${week} for you to sign.`, `/interns/logbooks/${ctx.employee!._id}?week=${week}`);
  done(`/me/logbook?week=${week}`, `Week ${week} sent to your mentor.`);
}

/** I2: mentor (or HR) signs a week. */
export async function mentorSign(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const id = idOrNull(str(fd, "id"));
  const book = id ? await Logbook.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!book) fail("/interns", "That logbook week wasn’t found.");
  const intern = await Employee.findById(book.employeeId).select("name mentorId managerId supervisor").lean();
  const here = `/interns/logbooks/${book.employeeId}?week=${book.week}`;
  if (ctx.role === "manager" && String(intern?.mentorId ?? intern?.managerId) !== String(ctx.employee?._id)) fail(here, "Only this intern’s mentor or HR can sign.");
  if (!book.submittedAt) fail(here, "The intern hasn’t sent this week yet.");
  book.mentorSignedAt = new Date();
  book.mentorName = ctx.employee?.name ?? ctx.user.name;
  book.mentorComment = str(fd, "comment").slice(0, 1000);
  await book.save();
  await notify(ctx.company._id, book.employeeId, `Your mentor signed logbook week ${book.week}.`, `/me/logbook?week=${book.week}`);
  if (intern?.supervisor?.email && intern.supervisor.token) {
    await companyEmail(ctx.company, intern.supervisor.email, "school_update", { supervisor: intern.supervisor.name ?? "", student: intern.name, what: `Logbook week ${book.week} is ready to sign`, detail: `their mentor has signed logbook week ${book.week}, and it is ready for your signature`, link: hrLink(`/supervisor/${intern.supervisor.token}`) }, { dedupeKey: `school:logbook:${book._id}` });
  }
  await log(ctx, "Signed logbook week", `${intern?.name} · week ${book.week}`);
  done(here, `Week ${book.week} signed. It now goes to the school supervisor.`);
}

/** J2: move an internship applicant. */
export async function moveApplicant(fd: FormData) {
  const ctx = await mutCtx([...HR]);
  const id = idOrNull(str(fd, "id"));
  const stage = str(fd, "stage");
  const a = id ? await Application.findOne({ _id: id, companyId: ctx.company._id, isInternship: true }) : null;
  if (!a) fail("/interns/applications", "That application wasn’t found.");
  if (!(INTERN_STAGES as readonly string[]).includes(stage)) fail(`/interns/applications/${id}`, "Choose a stage.");
  a.stage = stage;
  await a.save();
  await log(ctx, `Applicant moved to ${stage}`, a.name);
  done(back(fd, `/interns/applications/${id}`), `${a.name} moved to ${stage === "rejected" ? "not this time" : stage}.`);
}

/** J3: prepare and send the acceptance letter. The student accepts from a link. */
export async function sendAcceptance(fd: FormData) {
  const ctx = await mutCtx([...HR]);
  const id = idOrNull(str(fd, "id"));
  const a = id ? await Application.findOne({ _id: id, companyId: ctx.company._id, isInternship: true }) : null;
  if (!a) fail("/interns/applications", "That application wasn’t found.");
  const here = `/interns/applications/${id}/accept`;
  const start = date(fd, "start"), end = date(fd, "end");
  const mentorId = idOrNull(str(fd, "mentorId"));
  const cohortId = idOrNull(str(fd, "cohortId"));
  if (!start || !end || end <= start) fail(here, "Check the start and end dates.");
  if (!mentorId) fail(here, "Choose a mentor.");
  const year = start.getUTCFullYear();
  const prefix = await staffPrefix(ctx.company._id, ctx.company.initials);
  const n = (await Application.countDocuments({ companyId: ctx.company._id, "acceptance.letterRef": new RegExp(`-${year}-`) })) + 1;
  const token = a.acceptance?.token || randomToken();
  a.acceptance = {
    department: str(fd, "department"), mentorId, start, end, stipend: num(fd, "stipend"), cohortId: cohortId ?? undefined,
    letterRef: a.acceptance?.letterRef || `${prefix}-SIW-${year}-${String(n).padStart(3, "0")}`, sentAt: new Date(), token,
  } as never;
  if (!a.supervisorToken) a.supervisorToken = randomToken();
  if (a.stage === "applied" || a.stage === "screening" || a.stage === "chat") a.stage = "shortlisted";
  await a.save();
  const link = hrLink(`/accept/${token}`);
  const stipend = num(fd, "stipend");
  const r = await companyEmail(ctx.company, a.email, "acceptance", {
    first: firstName(a.name), department: str(fd, "department") || "your department", dates: `${lagosDate(start, true)} to ${lagosDate(end, true)}`,
    stipend: stipend > 0 ? naira(stipend) : "", by: lagosDate(Date.now() + 7 * 864e5, true), ref: String((a.acceptance as { letterRef?: string } | undefined)?.letterRef ?? ""), link,
  }, { now: true });
  await log(ctx, "Sent acceptance letter", a.name);
  done(`/interns/applications/${id}/letter`, r.sent ? `Acceptance letter emailed to ${firstName(a.name)}. The link is also on this page.` : `Acceptance letter ready. Send ${firstName(a.name)} the link shown on this page.`);
}

/** I-K: plan rotations for an intern (department, mentor, weeks). */
export async function saveRotations(fd: FormData) {
  const ctx = await mutCtx([...HR]);
  const id = idOrNull(str(fd, "id"));
  const e = id ? await Employee.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!e) fail("/interns/rotations", "That intern wasn’t found.");
  const depts = strs(fd, "dept"), mentors = fd.getAll("mentor").map((v) => idOrNull(String(v))), starts = fd.getAll("from").map(Number), ends = fd.getAll("to").map(Number);
  const rows = depts.map((d, i) => ({ department: d, mentorId: mentors[i] ?? undefined, startWeek: starts[i] || 1, endWeek: ends[i] || starts[i] || 1 })).filter((r) => r.department);
  for (const r of rows) if (r.endWeek < r.startWeek) fail(`/interns/rotations?edit=${id}`, `Check the weeks for ${r.department}.`);
  e.rotations = rows as never;
  const now = rows.find((r) => weekOf(e.startDate) >= r.startWeek && weekOf(e.startDate) <= r.endWeek);
  if (now?.mentorId) e.mentorId = now.mentorId;
  await e.save();
  done(`/interns/rotations?cohort=${e.cohortId ?? ""}`, `Rotations saved for ${e.name}.`);
}

/** K2: the mentor's final evaluation. */
export async function saveEvaluation(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const id = idOrNull(str(fd, "id"));
  const e = id ? await Employee.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!e) fail("/interns/evaluations", "That intern wasn’t found.");
  const here = `/interns/${id}/evaluation`;
  if (ctx.role === "manager" && String(e.mentorId) !== String(ctx.employee?._id)) fail(here, "Only the intern’s mentor or HR can write this.");
  const ratings: Record<string, number> = {};
  for (const k of strs(fd, "key")) { const v = num(fd, `r:${k}`); if (v >= 1 && v <= 5) ratings[k] = v; }
  const submit = str(fd, "intent") === "submit";
  if (submit && Object.keys(ratings).length < strs(fd, "key").length) fail(here, "Rate every area before submitting.");
  const vals = Object.values(ratings);
  e.evaluation = { ratings, overall: vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : undefined, strengths: str(fd, "strengths"), improve: str(fd, "improve"), recommendation: str(fd, "recommendation"), by: ctx.employee?.name ?? ctx.user.name, at: submit ? new Date() : undefined } as never;
  if (submit) {
    const ex = e.exitChecklist.find((x) => /evaluation/i.test(x.label ?? ""));
    if (ex) ex.done = true;
    const f = e.forms.find((x) => /ITF|assessment/i.test(x.name ?? ""));
    if (f && !f.companySignedAt) { f.companySignedAt = new Date(); f.companySignedBy = ctx.user.name; }
  }
  await e.save();
  await log(ctx, submit ? "Submitted final evaluation" : "Saved evaluation draft", e.name);
  done(submit ? `/interns/${id}/forms` : here, submit ? "Final evaluation submitted. The employer’s assessment form is now signed." : "Draft saved.");
}

/** K3: the intern's self-assessment. */
export async function saveSelfAssessment(fd: FormData) {
  const ctx = await mutCtx(["intern", "employee"]);
  if (!ctx.employee) fail("/me", "Your account isn’t linked to a staff record.");
  const e = await Employee.findById(ctx.employee._id);
  if (!e) fail("/me", "Your record wasn’t found.");
  const ratings: Record<string, number> = {};
  for (const k of strs(fd, "key")) { const v = num(fd, `r:${k}`); if (v >= 1 && v <= 5) ratings[k] = v; }
  if (str(fd, "workedOn").length < 10) fail("/me/self-assessment", "Tell us what you worked on.");
  e.selfAssessment = { workedOn: str(fd, "workedOn").slice(0, 3000), skills: str(fd, "skills").slice(0, 3000), improve: str(fd, "improve").slice(0, 3000), ratings, at: new Date() } as never;
  const ex = e.exitChecklist.find((x) => /self/i.test(x.label ?? ""));
  if (ex) ex.done = true;
  await e.save();
  if (e.mentorId) await notify(ctx.company._id, e.mentorId, `${e.name} submitted their self-assessment.`, `/interns/${e._id}/evaluation`);
  done("/me/finish", "Self-assessment submitted. Thank you!");
}

/** K4: HR signs a school form for the company. */
export async function signForm(fd: FormData) {
  const ctx = await mutCtx([...HR]);
  const id = idOrNull(str(fd, "id"));
  const i = num(fd, "i");
  const e = id ? await Employee.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!e || !e.forms[i]) fail("/interns/evaluations", "That form wasn’t found.");
  e.forms[i]!.companySignedAt = new Date();
  e.forms[i]!.companySignedBy = ctx.user.name;
  await e.save();
  if (e.supervisor?.email && e.supervisor.token) {
    await companyEmail(ctx.company, e.supervisor.email, "school_update", { supervisor: e.supervisor.name ?? "", student: e.name, what: `${e.forms[i]!.name} is signed`, detail: `${ctx.company.name} has signed the ${e.forms[i]!.name}`, link: hrLink(`/supervisor/${e.supervisor.token}`) }, { dedupeKey: `school:form:${e._id}:${i}:${e.forms[i]!.companySignedAt?.getTime()}` });
  }
  done(`/interns/${id}/forms`, `${e.forms[i]!.name} signed for ${ctx.company.name}.`);
}

/** K6: tick an exit item. */
export async function toggleExit(fd: FormData) {
  const ctx = await mutCtx([...HR]);
  const id = idOrNull(str(fd, "id"));
  const i = num(fd, "i");
  const e = id ? await Employee.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!e || !e.exitChecklist[i]) fail("/interns/evaluations", "That item wasn’t found.");
  e.exitChecklist[i]!.done = !e.exitChecklist[i]!.done;
  await e.save();
  done(`/interns/${id}/exit`, e.exitChecklist[i]!.done ? "Done." : "Moved back to to-do.");
}

/** K7: finish the programme: issue the certificate and close access. */
export async function completeProgramme(fd: FormData) {
  const ctx = await mutCtx([...HR]);
  const id = idOrNull(str(fd, "id"));
  const e = id ? await Employee.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!e) fail("/interns/evaluations", "That intern wasn’t found.");
  if (e.completedAt) done(`/interns/${id}/complete`, "This programme is already complete.");
  const open = e.exitChecklist.filter((x) => !x.done && !/close app/i.test(x.label ?? ""));
  if (open.length && str(fd, "force") !== "on") fail(`/interns/${id}/exit`, `${open.length} item${open.length === 1 ? " is" : "s are"} still open: ${open.map((x) => x.label).slice(0, 3).join(", ")}.`);
  const cohort = e.cohortId ? await Cohort.findById(e.cohortId).lean() : null;
  const kind = cohort?.kind === "nysc" ? "National Youth Service Corps (NYSC) primary assignment" : cohort?.kind === "graduate" ? "Graduate Trainee Programme" : cohort?.kind === "apprentice" ? "Apprenticeship" : "Students Industrial Work Experience Scheme (SIWES)";
  const span = [e.startDate, e.endDate ?? new Date()].map((d) => new Date(d!).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" })).join(" – ");
  const depts = [...new Set([e.department, ...(e.rotations ?? []).map((r) => r.department)].filter(Boolean))].join(" and ");
  const cert = await issueCertificate({ companyId: ctx.company._id, employeeId: e._id, recipientName: e.name, title: kind, detail: `${depts}, ${span}`, kind: "internship" });
  e.completedAt = new Date();
  e.certificateId = cert._id;
  e.status = "exited";
  for (const x of e.exitChecklist) x.done = true;
  await e.save();
  await User.updateOne({ employeeId: e._id, role: "intern" }, { $set: { status: "disabled" } });
  // The intern gets their certificate (design P8); the school supervisor is told it has been issued.
  const verify = `${urls.website()}/verify?no=${encodeURIComponent(cert.number)}`;
  await companyEmail(ctx.company, e.email, "completion", { first: firstName(e.name), dates: span, number: cert.number, link: verify }, { now: true, dedupeKey: `completion:${cert._id}` });
  if (e.supervisor?.email && e.supervisor.token) {
    await companyEmail(ctx.company, e.supervisor.email, "school_update", { supervisor: e.supervisor.name ?? "", student: e.name, what: "Programme complete", detail: `${e.name} has completed the programme, and certificate ${cert.number} has been issued`, link: hrLink(`/supervisor/${e.supervisor.token}`) }, { dedupeKey: `school:complete:${cert._id}` });
  }
  await log(ctx, "Completed programme", `${e.name} · ${cert.number}`);
  done(`/interns/${id}/complete`, `Programme complete. Certificate ${cert.number} issued.`);
}

/** Add a placed student straight to a cohort (for students HR recruited outside the app). */
export async function addInternDirect(fd: FormData) {
  const ctx = await mutCtx([...HR]);
  const name = str(fd, "name").slice(0, 120);
  const cohortId = idOrNull(str(fd, "cohortId"));
  const cohort = cohortId ? await Cohort.findOne({ _id: cohortId, companyId: ctx.company._id }).lean() : null;
  if (name.length < 2 || !cohort) fail("/interns", "Enter a name and choose a cohort.");
  const staffType = cohort.kind === "nysc" ? "nysc" : cohort.kind === "apprentice" ? "apprentice" : "intern";
  const e = await Employee.create({ companyId: ctx.company._id, staffNo: await nextStaffNo(ctx.company._id, `${await staffPrefix(ctx.company._id, ctx.company.initials)}-I`), name, staffType, jobTitle: `${str(fd, "department") || "General"} ${staffType === "nysc" ? "Corps member" : "Intern"}`, department: str(fd, "department"), school: str(fd, "school"), cohortId: cohort._id, startDate: cohort.start, endDate: cohort.end, stipend: num(fd, "stipend"), monthlyGross: num(fd, "stipend") });
  done(`/people/${e._id}`, `${name} added to ${cohort.name}.`);
}

/**
 * Send the school or NYSC supervisor a fresh secure link. The old link stops working, and the new one works for
 * 30 more days (or until 30 days after the programme ends, whichever is later).
 */
export async function renewSupervisorLink(fd: FormData) {
  const ctx = await mutCtx([...HR]);
  const id = idOrNull(str(fd, "id"));
  const e = id ? await Employee.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!e) fail("/interns", "That intern wasn’t found.");
  const to = `/interns/${e._id}/forms`;
  if (!e.supervisor?.email) fail(to, "Add the supervisor’s email first.");
  const token = randomToken();
  const end = e.endDate ? new Date(e.endDate).getTime() + SUPERVISOR_DAYS_AFTER * 864e5 : 0;
  e.supervisor.token = token;
  e.supervisor.validUntil = new Date(Math.max(end, Date.now() + SUPERVISOR_DAYS_AFTER * 864e5));
  await e.save();
  const r = await companyEmail(ctx.company, e.supervisor.email, "school_update", {
    supervisor: e.supervisor.name ?? "", student: e.name, what: "Your new secure link",
    detail: `here is a new link to review ${e.name}’s logbook and forms. Your old link no longer works`, link: hrLink(`/supervisor/${token}`),
  }, { now: true });
  await log(ctx, "Sent a fresh supervisor link", e.name);
  done(to, r.sent ? `A fresh link was emailed to ${e.supervisor.email}. The old link no longer works.` : "Fresh link made. Copy it from this page and send it to the supervisor. The old link no longer works.");
}
