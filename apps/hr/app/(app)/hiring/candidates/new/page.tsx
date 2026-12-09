import type { Metadata } from "next";
import { Employee, Job } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { sp } from "@/lib/data";
import { Pipeline } from "../../pipeline/view";
import { addCandidate } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Add candidate" };

/** M3: add a candidate who didn't apply through the careers page. */
export default async function AddCandidatePage({ searchParams }: PageProps<"/hiring/candidates/new">) {
  const ctx = await requireRole(["owner", "hr", "manager"]);
  const job = sp((await searchParams).job);
  const [jobs, staff] = await Promise.all([
    Job.find({ companyId: ctx.company._id, status: { $ne: "closed" }, isInternship: { $ne: true } }).select("title").lean(),
    Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).select("name").sort({ name: 1 }).lean(),
  ]);
  const close = `/hiring/pipeline${job ? `?job=${job}` : ""}`;
  return (
    <>
      <Pipeline ctx={ctx} jobId={job} more="" />
      <Dialog title="Add candidate" sub="For people who didn’t apply through the careers page" close={close} footer={<><LinkBtn href={close}>Cancel</LinkBtn><Submit form="cand">Add candidate</Submit></>}>
        <form id="cand" action={addCandidate} className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="field"><label htmlFor="name">Full name</label><input id="name" name="name" required className="inp" /></div>
            <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required className="inp" /></div>
            <div className="field"><label htmlFor="phone">Phone</label><input id="phone" name="phone" type="tel" className="inp" placeholder="+234" /></div>
            <div className="field"><label htmlFor="jobId">Job</label><select id="jobId" name="jobId" className="inp" defaultValue={job || String(jobs[0]?._id ?? "")}>{jobs.map((j) => <option key={String(j._id)} value={String(j._id)}>{j.title}</option>)}</select></div>
            <div className="field"><label htmlFor="source">Source</label><select id="source" name="source" className="inp"><option>Referral</option><option>LinkedIn</option><option>Jobberman</option><option>Walk-in</option><option>Agency</option><option>Other</option></select></div>
            <div className="field"><label htmlFor="referredBy">Referred by</label><input id="referredBy" name="referredBy" list="staff" className="inp" placeholder="Optional" /><datalist id="staff">{staff.map((s) => <option key={String(s._id)} value={s.name} />)}</datalist></div>
          </div>
          <div className="field"><label htmlFor="cv">CV</label><input id="cv" name="cv" type="file" accept=".pdf,.doc,.docx" className="inp h-auto! py-2" /><span className="hint">PDF or Word. Only the file name is kept in this version.</span></div>
          <div className="field"><label htmlFor="stage">Start at stage</label><select id="stage" name="stage" className="inp" defaultValue="screening"><option value="applied">Applied</option><option value="screening">Screening</option><option value="interview">Interview</option></select></div>
        </form>
      </Dialog>
    </>
  );
}
