import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logbook, Employee } from "@workforce/db";
import { LogbookWeek } from "@/components/logbook";
import { Card, PageHead } from "@/components/ui";
import { PrintButton, Submit } from "@/components/client";
import { idOrNull, sp, weekOf } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { mentorSign } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Logbook" };

/** I2: the mentor's (or HR's) view of an intern's logbook. */
export default async function InternLogbookPage({ params, searchParams }: PageProps<"/interns/logbooks/[id]">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const oid = idOrNull(id);
  const e = oid ? await Employee.findOne({ _id: oid, companyId: ctx.company._id }).lean() : null;
  if (!e) notFound();
  if (ctx.role === "manager" && String(e.mentorId) !== String(ctx.employee?._id) && String(e.managerId) !== String(ctx.employee?._id)) notFound();
  const pending = await Logbook.findOne({ employeeId: e._id, submittedAt: { $ne: null }, mentorSignedAt: null }).sort({ week: 1 }).lean();
  const week = Number(sp(q.week)) || pending?.week || Math.max(1, weekOf(e.startDate));
  const book = await Logbook.findOne({ employeeId: e._id, week }).lean();
  const mentor = e.mentorId ? await Employee.findById(e.mentorId).select("name").lean() : null;
  const canSign = ctx.role !== "auditor" && book?.submittedAt && !book.mentorSignedAt;
  return (
    <>
      <PageHead title={`Logbook · ${e.name}`} sub={[e.jobTitle, e.school].filter(Boolean).join(" · ")} crumbs={[{ label: "Interns and trainees", href: "/interns" }, { label: e.name }]} actions={<PrintButton>Export for school (PDF)</PrintButton>} />
      <LogbookWeek e={e} week={week} base={`/interns/logbooks/${id}`} mentorName={mentor?.name}>
        {canSign ? (
          <Card title={`Sign week ${week}`}>
            <form action={mentorSign} className="flex flex-col gap-3">
              <input type="hidden" name="id" value={String(book!._id)} />
              <div className="field"><label htmlFor="comment">Mentor comment</label><textarea id="comment" name="comment" rows={3} className="inp" placeholder="What went well this week?" /></div>
              <Submit>Sign week {week}</Submit>
            </form>
          </Card>
        ) : null}
      </LogbookWeek>
    </>
  );
}
