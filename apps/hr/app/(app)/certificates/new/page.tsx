import type { Metadata } from "next";
import { Award } from "lucide-react";
import { Course, Employee } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { CertificateList } from "../list";
import { issueCert } from "../../performance/actions";

export const instant = false;
export const metadata: Metadata = { title: "Issue certificate" };

/** M7: issue a certificate. */
export default async function IssueCertificatePage() {
  const ctx = await requireRole(["owner", "hr"]);
  const [people, courses] = await Promise.all([Employee.find({ companyId: ctx.company._id }).select("name").sort({ name: 1 }).lean(), Course.find({ companyId: ctx.company._id }).select("title").lean()]);
  return (
    <>
      <CertificateList ctx={ctx} />
      <Dialog title="Issue certificate" sub="It gets a number anyone can check on your verification page" icon={Award} close="/certificates" footer={<><LinkBtn href="/certificates">Cancel</LinkBtn><Submit form="cert">Issue certificate</Submit></>}>
        <form id="cert" action={issueCert} className="flex flex-col gap-4">
          <div className="field"><label htmlFor="employeeId">Person</label><select id="employeeId" name="employeeId" className="inp" defaultValue=""><option value="">Someone not on the staff list…</option>{people.map((p) => <option key={String(p._id)} value={String(p._id)}>{p.name}</option>)}</select></div>
          <div className="field"><label htmlFor="recipientName">Name on the certificate (if not on the list)</label><input id="recipientName" name="recipientName" className="inp" /></div>
          <div className="field"><label htmlFor="title">For</label><input id="title" name="title" list="courses" required className="inp" placeholder="e.g. Fire safety and evacuation" /><datalist id="courses">{courses.map((c) => <option key={String(c._id)} value={c.title} />)}</datalist></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="field"><label htmlFor="kind">Type</label><select id="kind" name="kind" className="inp"><option value="training">Training completion</option><option value="internship">Internship completion</option></select></div>
            <div className="field"><label htmlFor="detail">Detail line</label><input id="detail" name="detail" className="inp" placeholder="e.g. 3 hours · 14 October 2026" /></div>
          </div>
        </form>
      </Dialog>
    </>
  );
}
