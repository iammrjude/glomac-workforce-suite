import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Plus } from "lucide-react";
import { Application, Cohort, Employee, Logbook } from "@workforce/db";
import { Badge, Bar, Card, Chips, cn, Empty, PageHead, Table, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { sp, STAFF_TONE, staffLabel, weekOf } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { dshort } from "@/lib/time";
import { createCohort } from "./actions";
import { InternTabs, PROGRAMME_STEPS } from "./tabs";

export const instant = false;
export const metadata: Metadata = { title: "Interns and trainees" };

const KIND: Record<string, string> = { siwes: "SIWES", nysc: "NYSC", graduate: "Graduate trainees", apprentice: "Apprentices" };

/** I1: cohorts, where each one is, and every intern's rotation and logbook. */
export default async function InternsPage({ searchParams }: PageProps<"/interns">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const sel = sp((await searchParams).cohort);
  const cid = ctx.company._id;
  const cohorts = await Cohort.find({ companyId: cid }).sort({ start: -1 }).lean();
  const counts = new Map((await Employee.aggregate<{ _id: string; n: number }>([{ $match: { companyId: cid, cohortId: { $ne: null }, status: { $ne: "exited" } } }, { $group: { _id: "$cohortId", n: { $sum: 1 } } }])).map((c) => [String(c._id), c.n]));
  const apps = await Application.countDocuments({ companyId: cid, isInternship: true, stage: { $nin: ["rejected"] } });
  const filter: Record<string, unknown> = { companyId: cid, staffType: { $in: ["intern", "nysc", "apprentice"] }, status: { $ne: "exited" } };
  if (sel) filter.cohortId = sel;
  if (ctx.role === "manager") filter.$or = [{ mentorId: ctx.employee?._id }, { managerId: ctx.employee?._id }];
  const interns = await Employee.find(filter).sort({ name: 1 }).lean();
  const mentors = new Map((await Employee.find({ _id: { $in: interns.map((i) => i.mentorId) } }).select("name").lean()).map((m) => [String(m._id), m.name]));
  const books = await Logbook.find({ employeeId: { $in: interns.map((i) => i._id) } }).sort({ week: -1 }).lean();
  const cohortOf = new Map(cohorts.map((c) => [String(c._id), c]));
  const admin = ctx.role === "owner" || ctx.role === "hr";
  const now = new Date();
  const stepFor = (c: (typeof cohorts)[number]) => (c.status === "planned" ? 1 : c.status === "finishing" || (c.end && new Date(c.end).getTime() - now.getTime() < 14 * 864e5) ? 4 : 3);
  const active = cohorts.find((c) => String(c._id) === sel) ?? cohorts.find((c) => c.status === "active");
  return (
    <>
      <PageHead title={ctx.role === "manager" ? "Interns I mentor" : "Interns and trainees"} sub="SIWES students, NYSC members, graduate trainees and apprentices — from application to certificate" />
      <InternTabs on="cohorts" />
      {cohorts.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cohorts.slice(0, 8).map((c) => {
            const n = counts.get(String(c._id)) ?? 0;
            const wk = Math.min(c.weeks ?? 24, weekOf(c.start));
            const ending = c.end && new Date(c.end) > now && new Date(c.end).getTime() - now.getTime() < 7 * 864e5;
            const label = c.status === "planned" ? `Starts ${dshort(c.start)} · applications open` : c.status === "done" || (c.end && new Date(c.end) < now) ? "Finished" : ending ? "Final week" : `Week ${wk} of ${c.weeks}`;
            return (
              <Link key={String(c._id)} href={`/interns?cohort=${c._id}`} scroll={false} className={cn("card flex flex-col gap-2 text-inherit no-underline hover:border-teal", sel === String(c._id) && "border-teal ring-1 ring-teal")}>
                <div className="flex items-center justify-between gap-2"><Badge tone={c.status === "planned" ? "gray" : ending ? "gold" : "teal"}>{label}</Badge><span className="text-[12.5px] text-muted">{c.status === "planned" ? `${apps} applications` : `${n} ${n === 1 ? "person" : "people"}`}</span></div>
                <h3 className="text-[15px]">{c.name}</h3>
                <p className="text-[12.5px] text-muted">{KIND[c.kind ?? "siwes"]} · {dshort(c.start)} – {dshort(c.end)}</p>
                {c.status !== "planned" ? <Bar value={Math.min(100, (wk / (c.weeks || 24)) * 100)} label={`${c.name} progress`} /> : null}
              </Link>
            );
          })}
        </div>
      ) : <Empty icon={GraduationCap} title="No cohorts yet" text="Create a cohort for your SIWES students, NYSC members or graduate trainees." />}
      {active ? (
        <Card>
          <ol className="flex flex-wrap items-center gap-2 text-[12.5px]">
            {PROGRAMME_STEPS.map((s, i) => <li key={s} className={cn("rounded-full px-3 py-1.5 font-semibold", i < stepFor(active) ? "bg-teal-50 text-teal" : i === stepFor(active) ? "bg-navy text-white" : "bg-[#eef0f3] text-muted")}>{s}</li>)}
          </ol>
          <p className="mt-3 text-[13px] text-muted">Every intern moves through these stages. {active.name} is at <b>{PROGRAMME_STEPS[stepFor(active)]}</b>.</p>
        </Card>
      ) : null}
      <Chips label="Cohorts" items={[{ label: "All", href: "/interns", on: !sel, n: interns.length }, ...cohorts.filter((c) => counts.get(String(c._id))).map((c) => ({ label: c.name, href: `/interns?cohort=${c._id}`, on: sel === String(c._id), n: counts.get(String(c._id)) }))]} />
      <Table
        caption="Interns"
        cols={[{ label: "Intern" }, { label: "School", hide: "lg" }, { label: "Mentor now" }, { label: "Rotation", hide: "md" }, { label: "Progress" }, { label: "Logbook" }, { label: "" }]}
        rows={interns.map((e) => {
          const c = cohortOf.get(String(e.cohortId)); const weeks = c?.weeks ?? 24; const wk = Math.min(weeks, weekOf(e.startDate));
          const rot = e.rotations?.find((r) => wk >= (r.startWeek ?? 0) && wk <= (r.endWeek ?? 99));
          const last = books.find((b) => String(b.employeeId) === String(e._id));
          const lb = !last ? ["No entries", "gray"] : !last.submittedAt ? [`Week ${last.week} in progress`, "gray"] : !last.mentorSignedAt ? [`Week ${last.week} to sign`, "gold"] : !last.schoolSignedAt ? [`Week ${last.week} with school`, "navy"] : [`Week ${last.week} signed`, "teal"];
          return {
            key: String(e._id), href: `/interns/logbooks/${e._id}`,
            cells: [<Who key="w" name={e.name} sub={e.department} size={30} />, e.school || "—", mentors.get(String(e.mentorId)) ?? "—", rot?.department ?? e.department, <span key="p" className="flex items-center gap-2"><Bar value={(wk / weeks) * 100} className="w-20" label={`${e.name} progress`} /><span className="text-[12.5px] tabular-nums text-muted">W{wk}</span></span>, <Badge key="l" tone={lb[1]}>{lb[0]}</Badge>, null],
            phone: { title: e.name, sub: `${staffLabel(e.staffType)} · week ${wk} of ${weeks}`, right: <Badge tone={lb[1]}>{lb[0]}</Badge> },
          };
        })}
        empty="No interns in this cohort yet."
      />
      {admin ? (
        <Card title="New cohort">
          <form action={createCohort} className="grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto] md:items-end">
            <div className="field"><label htmlFor="name">Name</label><input id="name" name="name" required className="inp" placeholder="e.g. SIWES Cohort D" /></div>
            <div className="field"><label htmlFor="kind">Programme</label><select id="kind" name="kind" className="inp"><option value="siwes">SIWES</option><option value="nysc">NYSC</option><option value="graduate">Graduate trainees</option><option value="apprentice">Apprentices</option></select></div>
            <div className="field"><label htmlFor="start">Starts</label><input id="start" name="start" type="date" required className="inp" /></div>
            <div className="field"><label htmlFor="end">Ends</label><input id="end" name="end" type="date" required className="inp" /></div>
            <Submit icon={<Plus size={16} aria-hidden />}>Create</Submit>
          </form>
        </Card>
      ) : null}
      <p className="text-[12.5px] text-muted"><Badge tone={STAFF_TONE.intern}>Interns</Badge> keep a weekly logbook in the app; mentors sign it, then the school supervisor signs from a secure link.</p>
    </>
  );
}
