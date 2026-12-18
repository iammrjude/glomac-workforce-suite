// apps/hr/app/(public)/actions.ts
"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Application, Company, connect, Employee, Logbook, nextStaffNo, notify, audit, supervisorLinkLive } from "@workforce/db";
import { lagosDate } from "@workforce/email";
import { companyEmail, hrLink } from "@/lib/emails";

const s = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" ? v.trim() : ""; };
function go(path: string, key: "ok" | "err", msg: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(msg)}`);
}
async function ip() { const h = await headers(); return (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown"; }

/** J5: the student accepts or declines the placement from their link. Accepting adds them to the staff list. */
export async function answerPlacement(fd: FormData) {
  await connect();
  const token = s(fd, "token");
  const back = `/accept/${token}`;
  const a = token.length > 20 ? await Application.findOne({ "acceptance.token": token }) : null;
  if (!a?.acceptance) go(back, "err", "This link isn’t valid any more. Ask HR for a new one.");
  if (a.acceptance.acceptedAt || a.acceptance.declinedAt) go(back, "err", "You’ve already answered this offer.");
  if (s(fd, "answer") === "decline") {
    a.acceptance.declinedAt = new Date(); a.stage = "rejected"; await a.save();
    await audit(a.companyId, a.name, "Declined internship placement", a.name);
    go(back, "ok", "You’ve declined the placement. Thank you for letting us know.");
  }
  if (s(fd, "agree") !== "on") go(back, "err", "Tick the box to accept the placement.");
  const phone = s(fd, "phone").slice(0, 30);
  const company = await Company.findById(a.companyId).lean();
  const one = await Employee.findOne({ companyId: a.companyId, staffNo: /^[A-Z]{2,5}-/ }).select("staffNo").lean();
  const prefix = `${one?.staffNo?.split("-")[0] ?? (company?.initials ?? "CO").slice(0, 3).toUpperCase()}-I`;
  const kind = /nysc/i.test(a.internshipType ?? "") ? "nysc" : "intern";
  const e = await Employee.create({
    companyId: a.companyId, staffNo: await nextStaffNo(a.companyId, prefix), name: a.name, email: a.email, phone: phone || a.phone, staffType: kind,
    jobTitle: `${a.acceptance.department ?? "General"} ${kind === "nysc" ? "Corps member" : "Intern"}`, department: a.acceptance.department ?? "", mentorId: a.acceptance.mentorId, managerId: a.acceptance.mentorId,
    startDate: a.acceptance.start, endDate: a.acceptance.end, stipend: a.acceptance.stipend ?? 0, monthlyGross: a.acceptance.stipend ?? 0, cohortId: a.acceptance.cohortId,
    school: a.school ?? "", course: a.course ?? "", supervisor: { name: a.supervisor?.name ?? "", email: a.supervisor?.email ?? "", token: a.supervisorToken },
    forms: [{ name: "Employer’s final assessment (ITF Form 8)", detail: "Filled from the mentor’s final evaluation" }, { name: "Student logbook", detail: "Exported from the app, signed weekly" }, { name: "Placement acceptance letter", detail: a.acceptance.letterRef ?? "", uploaded: true }],
    exitChecklist: ["Final evaluation by mentor", "Self-assessment", "School and ITF forms", "Return ID card and access tag", "Return laptop", "Final stipend paid", "Exit survey", "Close app and email access"].map((label) => ({ label, done: false })),
  });
  a.acceptance.acceptedAt = new Date(); a.acceptance.employeeId = e._id; a.stage = "accepted"; if (phone) a.phone = phone;
  await a.save();
  if (a.acceptance.mentorId) await notify(a.companyId, a.acceptance.mentorId, `${a.name} accepted the placement. You’re their mentor.`, `/people/${e._id}`);
  // Ask the school supervisor to confirm the placement (design P7)
  if (company && a.supervisor?.email && a.supervisorToken) {
    await companyEmail(company, a.supervisor.email, "placement", {
      supervisor: a.supervisor.name ?? "", student: a.name, matric: a.matricNo ?? "",
      dates: `${a.acceptance.start ? lagosDate(a.acceptance.start, true) : ""} to ${a.acceptance.end ? lagosDate(a.acceptance.end, true) : ""}`,
      link: hrLink(`/supervisor/${a.supervisorToken}`),
    }, { now: true, dedupeKey: `placement:${a._id}` });
  }
  await audit(a.companyId, a.name, "Accepted internship placement", `${a.name} · ${await ip()}`);
  go(back, "ok", "Placement accepted. HR will send your sign-in link before your first day.");
}

type Who = { email: string; name: string };
async function supervisorFor(token: string): Promise<Who | null> {
  if (token.length < 20) return null;
  /* Links stop working 30 days after the programme ends (HR can send a fresh one). */
  const e = await Employee.findOne({ "supervisor.token": token }).select("supervisor endDate").lean();
  if (e?.supervisor?.email) return supervisorLinkLive({ validUntil: e.supervisor.validUntil, endDate: e.endDate }) ? { email: e.supervisor.email, name: e.supervisor.name ?? "" } : null;
  const a = await Application.findOne({ supervisorToken: token }).select("supervisor endDate").lean();
  return a?.supervisor?.email && supervisorLinkLive({ endDate: a.endDate }) ? { email: a.supervisor.email, name: a.supervisor.name ?? "" } : null;
}

/** I3: the school supervisor signs (or questions) a logbook week. */
export async function schoolSignWeek(fd: FormData) {
  await connect();
  const token = s(fd, "token");
  const who = await supervisorFor(token);
  const back = `/supervisor/${token}?student=${s(fd, "student")}`;
  if (!who) go(`/supervisor/${token}`, "err", "This link isn’t valid any more.");
  const book = await Logbook.findById(s(fd, "id"));
  const e = book ? await Employee.findById(book.employeeId).select("supervisor name").lean() : null;
  if (!book || e?.supervisor?.email !== who.email) go(back, "err", "You can only sign your own students’ logbooks.");
  if (!book.mentorSignedAt) go(back, "err", "The mentor hasn’t signed this week yet.");
  if (s(fd, "intent") === "changes") {
    book.schoolComment = `Changes asked: ${s(fd, "comment").slice(0, 1000)}`; book.submittedAt = undefined; book.mentorSignedAt = undefined;
    await book.save();
    await notify(book.companyId, book.employeeId, `Your school supervisor asked for changes to week ${book.week}.`, `/me/logbook?week=${book.week}`);
    go(back, "ok", "Sent back to the student with your comment.");
  }
  book.schoolSignedAt = new Date(); book.schoolComment = s(fd, "comment").slice(0, 1000);
  await book.save();
  await audit(book.companyId, who.name || who.email, "School signed logbook", `${e.name} · week ${book.week} · ${await ip()}`);
  go(back, "ok", `Week ${book.week} signed. Thank you.`);
}

/** J6: the school confirms a placement. */
export async function schoolConfirm(fd: FormData) {
  await connect();
  const token = s(fd, "token");
  const who = await supervisorFor(token);
  const back = `/supervisor/${token}?app=${s(fd, "app")}`;
  if (!who) go(`/supervisor/${token}`, "err", "This link isn’t valid any more.");
  const a = await Application.findById(s(fd, "app"));
  if (!a || a.supervisor?.email !== who.email) go(back, "err", "You can only confirm your own students.");
  if (!a.acceptance?.acceptedAt) go(back, "err", "The student hasn’t accepted yet.");
  a.schoolConfirmedAt = new Date(); a.schoolNote = s(fd, "note").slice(0, 1000); a.stage = "confirmed";
  await a.save();
  await audit(a.companyId, who.name || who.email, "School confirmed placement", `${a.name} · ${await ip()}`);
  go(back, "ok", `Placement confirmed for ${a.name}.`);
}

/** K5: the school signs the final forms. */
export async function schoolFinal(fd: FormData) {
  await connect();
  const token = s(fd, "token");
  const who = await supervisorFor(token);
  const back = `/supervisor/${token}?final=${s(fd, "student")}`;
  if (!who) go(`/supervisor/${token}`, "err", "This link isn’t valid any more.");
  const e = await Employee.findById(s(fd, "student"));
  if (!e || e.supervisor?.email !== who.email) go(back, "err", "You can only sign for your own students.");
  if (s(fd, "name").length < 3) go(back, "err", "Type your name to sign.");
  for (const f of e.forms) if (!f.uploaded && f.companySignedAt && !f.schoolSignedAt) f.schoolSignedAt = new Date();
  const x = e.exitChecklist.find((c) => /school/i.test(c.label ?? ""));
  if (x) x.done = true;
  await e.save();
  await audit(e.companyId, s(fd, "name"), "School signed final forms", `${e.name} · ${await ip()}`);
  go(back, "ok", `Final forms signed for ${e.name}. Thank you.`);
}
