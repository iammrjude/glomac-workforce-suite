import "server-only";
import { notFound } from "next/navigation";
import { Attendance, Cohort, Course, Employee, Logbook } from "@workforce/db";
import { idOrNull, weekOf } from "@/lib/data";
import type { Ctx } from "@/lib/session";

/** One intern plus the facts the finishing screens show (K2–K7). */
export async function loadIntern(ctx: Ctx, id: string) {
  const oid = idOrNull(id);
  const e = oid ? await Employee.findOne({ _id: oid, companyId: ctx.company._id, staffType: { $in: ["intern", "nysc", "apprentice"] } }).lean() : null;
  if (!e) notFound();
  if (ctx.role === "manager" && String(e.mentorId) !== String(ctx.employee?._id)) notFound();
  const [cohort, mentor, books, att, courses] = await Promise.all([
    e.cohortId ? Cohort.findById(e.cohortId).lean() : null,
    e.mentorId ? Employee.findById(e.mentorId).select("name jobTitle").lean() : null,
    Logbook.find({ employeeId: e._id }).lean(),
    Attendance.countDocuments({ employeeId: e._id }),
    Course.countDocuments({ "enrolled.employeeId": e._id, "enrolled.status": { $in: ["completed", "done"] } }),
  ]);
  const weeks = cohort?.weeks ?? Math.max(1, weekOf(e.startDate, e.endDate ?? new Date()));
  const signed = books.filter((b) => b.mentorSignedAt).length;
  const doneMap = {
    evaluation: !!e.evaluation?.at, self: !!e.selfAssessment?.at,
    forms: !!e.forms?.length && e.forms.every((f) => f.schoolSignedAt || f.uploaded),
    exit: !!e.exitChecklist?.length && e.exitChecklist.every((x) => x.done), complete: !!e.completedAt,
  };
  return { e, cohort, mentor, books, weeks, signed, att, courses, doneMap };
}
