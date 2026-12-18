// apps/website/app/[company]/careers/actions.ts
"use server";

import { redirect } from "next/navigation";
import { Application } from "@workforce/db";
import { brandOf, queueEmail } from "@workforce/email";
import { EMAIL_RE, db, str } from "@/lib/db";
import { getCompany, getOpenJob } from "@/lib/company";
import { spamProblem } from "@/lib/spam";

export type ApplyState = { error?: string; values?: Record<string, string> };

const MAX = 5 * 1024 * 1024;
const fileOf = (fd: FormData, key: string) => {
  const f = fd.get(key);
  return f instanceof File && f.size > 0 ? f : null;
};

/** Saves a job or internship application. Files are checked but not stored yet (see TODO). */
export async function apply(slug: string, jobId: string, internship: boolean, _prev: ApplyState, fd: FormData): Promise<ApplyState> {
  const keys = ["name", "email", "phone", "city", "employer", "experience", "relocate", "cover", "school", "course", "level", "matricNo", "internshipType", "duration", "startDate", "department", "supervisorName", "supervisorEmail"];
  const values = Object.fromEntries(keys.map((k) => [k, str(fd, k, k === "cover" ? 3000 : 200)]));
  const fail = (error: string): ApplyState => ({ error, values });
  if ((values.name ?? "").length < 2) return fail("Please add your full name.");
  if (!EMAIL_RE.test(values.email ?? "")) return fail("Please enter a valid email address.");
  const cv = fileOf(fd, "cv");
  const letter = fileOf(fd, "letter");
  if (internship) {
    for (const [k, label] of [["phone", "phone number"], ["school", "school"], ["course", "course"], ["matricNo", "matric number"], ["startDate", "start date"]] as const) if (!values[k]) return fail(`Please add your ${label}.`);
    if (!letter) return fail("Please upload your school’s placement letter (IT letter).");
    if (values.supervisorEmail && !EMAIL_RE.test(values.supervisorEmail)) return fail("Please check your supervisor’s email address.");
  } else if (!cv) return fail("Please upload your CV.");
  if ((cv && cv.size > MAX) || (letter && letter.size > MAX)) return fail("Each file must be 5 MB or smaller.");
  if (fd.get("agree") !== "on") return fail("Please tick the box to agree to how we keep your application.");

  const company = await getCompany(slug);
  const job = company ? await getOpenJob(String(company._id), jobId) : null;
  if (!company || !job || Boolean(job.isInternship) !== internship) return fail("This role is no longer open.");
  await db();
  const spam = await spamProblem(fd, "apply");
  if (spam) return fail(spam);
  const email = values.email!.toLowerCase();
  if (await Application.exists({ jobId: job._id, email })) return fail("You have already applied for this role with this email.");
  const now = new Date();
  const yymm = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const n = (await Application.countDocuments({ companyId: company._id })) + 1;
  const reference = `${(company.initials ?? "CO").toUpperCase()}-${internship ? "INT" : "APP"}-${yymm}-${String(n).padStart(4, "0")}`;
  const months = Number.parseInt(values.duration ?? "", 10);
  const start = values.startDate ? new Date(values.startDate) : undefined;
  // TODO: upload the CV and placement letter to file storage (e.g. S3 or Cloudinary) and keep the link.
  await Application.create({
    companyId: company._id, jobId: job._id, isInternship: internship, name: values.name, email, phone: values.phone, location: values.city,
    source: "Careers page", stage: "applied", reference, cvName: cv?.name ?? "",
    coverNote: values.cover, experience: [values.employer, values.experience && `${values.experience} years`, values.relocate].filter(Boolean).join(" · "),
    ...(internship ? {
      school: values.school, course: values.course, level: values.level, matricNo: values.matricNo, internshipType: values.internshipType,
      durationMonths: Number.isFinite(months) ? months : undefined, startDate: start && !Number.isNaN(start.getTime()) ? start : undefined,
      departmentWanted: values.department, letterUploaded: Boolean(letter), supervisor: { name: values.supervisorName, email: values.supervisorEmail },
    } : {}),
  });
  // W18 / W20: "we've received your application", in the company's name
  await queueEmail({ to: email, kind: "application", brand: brandOf(company), companyId: company._id, dedupeKey: `application:${reference}`, data: { first: values.name!.split(" ")[0], role: job.title, internship: internship ? "1" : "" } }, { now: true });
  const q = new URLSearchParams({ ref: reference, role: job.title, kind: internship ? "internship" : "job" });
  redirect(`/${company.slug}/careers/applied?${q}`);
}
