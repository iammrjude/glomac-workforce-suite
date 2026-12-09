import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Application, Cohort, Employee, Job } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { idOrNull } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { ApplicantView } from "../view";
import { sendAcceptance } from "../../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Send acceptance letter" };

const day = (d?: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

/** J3: details for the acceptance letter. */
export default async function AcceptancePage({ params }: PageProps<"/interns/applications/[id]/accept">) {
  const ctx = await requireRole(["owner", "hr"]);
  const { id } = await params;
  const oid = idOrNull(id);
  const a = oid ? await Application.findOne({ _id: oid, companyId: ctx.company._id, isInternship: true }).lean() : null;
  if (!a) notFound();
  const [mentors, cohorts, job] = await Promise.all([
    Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" }, staffType: { $nin: ["intern", "nysc", "casual"] } }).select("name jobTitle").sort({ name: 1 }).lean(),
    Cohort.find({ companyId: ctx.company._id, status: { $ne: "done" } }).sort({ start: 1 }).lean(),
    a.jobId ? Job.findById(a.jobId).lean() : null,
  ]);
  const acc = a.acceptance;
  const depts = ctx.company.departments ?? [];
  const close = `/interns/applications/${id}`;
  const cohortGuess = cohorts.find((c) => job?.startDate && c.start && Math.abs(new Date(c.start).getTime() - new Date(job.startDate).getTime()) < 20 * 864e5) ?? cohorts.find((c) => c.status === "planned");
  return (
    <>
      <ApplicantView ctx={ctx} id={id} />
      <Dialog title="Send acceptance letter" sub={`${a.name} · ${a.school ?? ""}`} close={close} width={620} footer={<><LinkBtn href={close}>Cancel</LinkBtn><Submit form="acc">Prepare letter</Submit></>}>
        <form id="acc" action={sendAcceptance} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="field"><label htmlFor="cohortId">Cohort</label><select id="cohortId" name="cohortId" className="inp" defaultValue={String(acc?.cohortId ?? cohortGuess?._id ?? "")}><option value="">No cohort</option>{cohorts.map((c) => <option key={String(c._id)} value={String(c._id)}>{c.name}</option>)}</select></div>
            <div className="field"><label htmlFor="department">Department</label><select id="department" name="department" className="inp" defaultValue={acc?.department ?? a.departmentWanted ?? depts[0]}>{[...new Set([...depts, a.departmentWanted ?? ""].filter(Boolean))].map((d) => <option key={d}>{d}</option>)}</select></div>
            <div className="field"><label htmlFor="mentorId">Mentor</label><select id="mentorId" name="mentorId" required className="inp" defaultValue={String(acc?.mentorId ?? "")}><option value="" disabled>Choose a mentor</option>{mentors.map((m) => <option key={String(m._id)} value={String(m._id)}>{m.name} · {m.jobTitle}</option>)}</select></div>
            <div className="field"><label htmlFor="stipend">Monthly stipend (₦)</label><input id="stipend" name="stipend" inputMode="numeric" className="inp" defaultValue={acc?.stipend ?? 80000} /></div>
            <div className="field"><label htmlFor="start">Start date</label><input id="start" name="start" type="date" required className="inp" defaultValue={day(acc?.start ?? a.startDate ?? job?.startDate)} /></div>
            <div className="field"><label htmlFor="end">End date</label><input id="end" name="end" type="date" required className="inp" defaultValue={day(acc?.end ?? a.endDate)} /></div>
          </div>
          <p className="text-[13px] text-muted">Next you’ll see the letter. The student accepts from a secure link, and their school supervisor then confirms the placement.</p>
        </form>
      </Dialog>
    </>
  );
}
