import type { Metadata } from "next";
import Link from "next/link";
import { Award, BookOpenCheck, Plus, TriangleAlert, Users } from "lucide-react";
import { Certificate, Course, Employee } from "@workforce/db";
import { Badge, Bar, Card, Chips, Kpi, KpiGrid, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { sp } from "@/lib/data";
import { getCtx } from "@/lib/session";
import { createCourse } from "../performance/actions";

export const instant = false;
export const metadata: Metadata = { title: "Training" };

const done = (s?: string | null) => s === "completed" || s === "done";

/** H4: the course catalogue, completion and what is overdue. */
export default async function TrainingPage({ searchParams }: PageProps<"/training">) {
  const ctx = await getCtx();
  const cat = sp((await searchParams).cat);
  const cid = ctx.company._id;
  const [courses, staff, certs] = await Promise.all([
    Course.find({ companyId: cid }).sort({ mandatory: -1, title: 1 }).lean(),
    Employee.countDocuments({ companyId: cid, status: { $ne: "exited" } }),
    Certificate.find({ companyId: cid, issuedAt: { $gte: new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)) } }).select("issuedAt").lean(),
  ]);
  const cats = [...new Set(courses.map((c) => c.category ?? "Other"))].sort();
  const list = cat === "mandatory" ? courses.filter((c) => c.mandatory) : cat ? courses.filter((c) => (c.category ?? "Other") === cat) : courses;
  const mand = courses.filter((c) => c.mandatory);
  const mandEnrol = mand.flatMap((c) => c.enrolled);
  const rate = mandEnrol.length ? Math.round((mandEnrol.filter((e) => done(e.status)).length / mandEnrol.length) * 100) : 0;
  const overdue = courses.flatMap((c) => (c.date && new Date(c.date) < new Date() ? c.enrolled.filter((e) => !done(e.status)).map(() => c.title) : []));
  const q = new Date(); const qStart = new Date(Date.UTC(q.getUTCFullYear(), Math.floor(q.getUTCMonth() / 3) * 3, 1));
  const admin = ctx.role === "owner" || ctx.role === "hr";
  return (
    <>
      <PageHead title="Training" sub="Courses, who has done them, and what is due" />
      <KpiGrid>
        <Kpi icon={BookOpenCheck} label="Completion rate" value={`${rate}%`} sub="Across mandatory courses" />
        <Kpi icon={TriangleAlert} tone="coral" label="Overdue" value={overdue.length} sub={[...new Set(overdue)].slice(0, 2).join(", ") || "Nothing overdue"} />
        <Kpi icon={Award} tone="green" label="Certificates issued" value={certs.length} sub={`${certs.filter((c) => new Date(c.issuedAt) >= qStart).length} this quarter`} href="/certificates" />
        <Kpi icon={Users} tone="navy" label="Courses" value={courses.length} sub={`${mand.length} mandatory`} />
      </KpiGrid>
      <Chips items={[{ label: "All courses", href: "/training", on: !cat, n: courses.length }, { label: "Mandatory", href: "/training?cat=mandatory", on: cat === "mandatory", n: mand.length }, ...cats.map((c) => ({ label: c, href: `/training?cat=${encodeURIComponent(c)}`, on: cat === c }))]} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((c) => {
            const d = c.enrolled.filter((e) => done(e.status)).length;
            const enrolled = c.enrolled.length;
            return (
              <article key={String(c._id)} className="card flex flex-col gap-3">
                <div className="flex flex-wrap gap-1.5"><Badge tone={c.mandatory ? "coral" : "gray"}>{c.mandatory ? "Mandatory" : "Optional"}</Badge><Badge tone="navy">{c.category ?? "Other"}</Badge></div>
                <h3 className="text-[16px]">{c.title}</h3>
                <p className="text-[13px] text-muted">{[c.hours ? `${c.hours} h` : "", c.trainer].filter(Boolean).join(" · ") || "—"}</p>
                <div><div className="mb-1 flex justify-between text-[13px]"><span>Completed</span><b>{d} of {enrolled || staff}</b></div><Bar value={enrolled ? (d / enrolled) * 100 : 0} label={`${c.title} completion`} /></div>
                <div className="flex gap-2"><Link href={`/training/${c._id}`} className="btn bs sm">Details</Link>{admin ? <Link href={`/training/${c._id}#enrol`} className="btn bs sm">Assign</Link> : null}</div>
              </article>
            );
          })}
          {!list.length ? <p className="text-[14px] text-muted">No courses here yet.</p> : null}
        </div>
        {admin ? (
          <Card title="New course">
            <form action={createCourse} className="flex flex-col gap-3">
              <div className="field"><label htmlFor="title">Title</label><input id="title" name="title" required className="inp" placeholder="e.g. First aid at work" /></div>
              <div className="grid grid-cols-2 gap-3"><div className="field"><label htmlFor="category">Category</label><input id="category" name="category" list="cats" className="inp" placeholder="Skills" /><datalist id="cats">{[...new Set(["Compliance", "Health and safety", "Skills", "Leadership", "Operations", ...cats])].map((c) => <option key={c} value={c} />)}</datalist></div><div className="field"><label htmlFor="hours">Hours</label><input id="hours" name="hours" type="number" step="0.5" min={0} className="inp" /></div></div>
              <div className="field"><label htmlFor="trainer">Provider or trainer</label><input id="trainer" name="trainer" className="inp" /></div>
              <div className="field"><label htmlFor="date">Due date or session date</label><input id="date" name="date" type="date" className="inp" /></div>
              <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" name="mandatory" className="size-4 accent-teal" />Mandatory</label>
              <Submit icon={<Plus size={16} aria-hidden />}>Add course</Submit>
            </form>
          </Card>
        ) : null}
      </div>
    </>
  );
}
