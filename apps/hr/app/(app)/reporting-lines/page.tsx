import type { Metadata } from "next";
import { TriangleAlert } from "lucide-react";
import { Employee } from "@workforce/db";
import { Badge, LinkBtn, PageHead, Table, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { sp, STAFF_TONE, staffLabel } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { setManager } from "../people/actions";

export const instant = false;
export const metadata: Metadata = { title: "Reporting lines" };

/** E5: line managers, mentors and school/NYSC supervisors in one table. */
export default async function ReportingLinesPage({ searchParams }: PageProps<"/reporting-lines">) {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  const edit = sp((await searchParams).edit);
  const people = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).sort({ name: 1 }).lean();
  const name = new Map(people.map((p) => [String(p._id), p.name]));
  const noManager = people.filter((p) => !p.managerId && p.jobTitle && !/director|ceo|chief|founder|owner|managing/i.test(p.jobTitle));
  const canEdit = ctx.role !== "auditor";
  return (
    <>
      <PageHead title="Reporting lines" sub="Who reports to whom, including supervisors for interns, trainees and NYSC members" crumbs={[{ label: "People", href: "/people" }, { label: "Reporting lines" }]} actions={<LinkBtn href="/org-chart">Org chart</LinkBtn>} />
      {noManager.length ? <div className="note"><TriangleAlert size={16} aria-hidden className="mt-0.5 flex-none" /><span><b>{noManager.length} {noManager.length === 1 ? "person has" : "people have"} no manager</b> — their leave requests go straight to HR until you set one.</span></div> : null}
      <Table
        caption="Reporting lines"
        cols={[{ label: "Person" }, { label: "Type" }, { label: "Line manager" }, { label: "Mentor / trainer", hide: "lg" }, { label: "School or NYSC supervisor", hide: "lg" }, { label: "" }]}
        rows={people.map((p) => {
          const open = edit === String(p._id);
          const mentor = p.mentorId ? `${name.get(String(p.mentorId))} (${p.staffType === "apprentice" ? "trainer" : "mentor"})` : "—";
          const change = canEdit ? (open ? (
            <form action={setManager} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={String(p._id)} /><input type="hidden" name="back" value="/reporting-lines" />
              <label><span className="sr-only">New line manager for {p.name}</span><select name="managerId" defaultValue={p.managerId ? String(p.managerId) : ""} className="inp h-9! w-44 text-[13px]"><option value="">No manager</option>{people.filter((x) => String(x._id) !== String(p._id) && !["intern", "nysc", "casual"].includes(x.staffType ?? "")).map((x) => <option key={String(x._id)} value={String(x._id)}>{x.name}</option>)}</select></label>
              <Submit small>Save</Submit>
            </form>
          ) : <LinkBtn small href={`/reporting-lines?edit=${p._id}`} scroll={false}>Change</LinkBtn>) : null;
          return {
            key: String(p._id),
            cells: [<Who key="w" name={p.name} sub={p.jobTitle} href={`/people/${p._id}`} />, <Badge key="t" tone={STAFF_TONE[p.staffType ?? "full_time"]}>{staffLabel(p.staffType)}</Badge>, p.managerId ? name.get(String(p.managerId)) : <span key="n" className="font-semibold text-coral">Not set</span>, mentor, p.supervisor?.name ? `${p.supervisor.name}${p.school ? `, ${p.school}` : ""}` : "—", change],
            phone: { title: p.name, sub: `Manager: ${p.managerId ? name.get(String(p.managerId)) : "not set"}${p.mentorId ? ` · ${mentor}` : ""}`, right: <Badge tone={STAFF_TONE[p.staffType ?? "full_time"]}>{staffLabel(p.staffType)}</Badge>, meta: change ?? undefined },
          };
        })}
      />
    </>
  );
}
