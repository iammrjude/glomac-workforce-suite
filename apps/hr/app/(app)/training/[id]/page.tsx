import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, Users } from "lucide-react";
import { Certificate, Course, Employee } from "@workforce/db";
import { Badge, Card, Kpi, KpiGrid, KV, PageHead, Table, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { idOrNull } from "@/lib/data";
import { getCtx } from "@/lib/session";
import { dlong, dshort } from "@/lib/time";
import { enrol, setProgress } from "../../performance/actions";

export const instant = false;
export const metadata: Metadata = { title: "Training programme" };

const done = (s?: string | null) => s === "completed" || s === "done";

/** H5: one course: details, who is enrolled, and certificates. */
export default async function CourseDetailPage({ params }: PageProps<"/training/[id]">) {
  const ctx = await getCtx();
  const id = idOrNull((await params).id);
  const c = id ? await Course.findOne({ _id: id, companyId: ctx.company._id }).lean() : null;
  if (!c) notFound();
  const people = new Map((await Employee.find({ _id: { $in: c.enrolled.map((e) => e.employeeId) } }).select("name jobTitle").lean()).map((p) => [String(p._id), p]));
  const certs = new Map((await Certificate.find({ companyId: ctx.company._id, title: c.title, employeeId: { $in: c.enrolled.map((e) => e.employeeId).filter((x): x is NonNullable<typeof x> => !!x) } }).select("employeeId number").lean()).map((x) => [String(x.employeeId), x]));
  const admin = ctx.role === "owner" || ctx.role === "hr";
  const mgr = admin || ctx.role === "manager";
  const me = c.enrolled.find((e) => String(e.employeeId) === String(ctx.employee?._id));
  const finished = c.enrolled.filter((e) => done(e.status)).length;
  const late = c.date && new Date(c.date) < new Date() ? c.enrolled.filter((e) => !done(e.status)).length : 0;
  const others = admin ? await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" }, _id: { $nin: c.enrolled.map((e) => e.employeeId) } }).select("name").sort({ name: 1 }).lean() : [];
  const rows = (mgr ? c.enrolled : c.enrolled.filter((e) => String(e.employeeId) === String(ctx.employee?._id)));
  return (
    <>
      <PageHead title={c.title} sub={[c.mandatory ? "Mandatory" : "Optional", c.category].filter(Boolean).join(" · ")} crumbs={[{ label: "Training", href: "/training" }, { label: c.title }]} />
      {me && !done(me.status) ? (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-teal/40 bg-teal-50">
          <span className="text-[14px]"><b>You’re enrolled.</b> {me.status === "in_progress" ? "HR marks it complete after the session or assessment." : "Start when you’re ready."}</span>
          {me.status !== "in_progress" ? <form action={setProgress}><input type="hidden" name="id" value={String(c._id)} /><input type="hidden" name="status" value="in_progress" /><Submit small>Start</Submit></form> : null}
        </div>
      ) : me && done(me.status) ? <div className="note teal"><CircleCheck size={16} aria-hidden className="mt-0.5 flex-none" />You completed this on {dlong(me.completedAt)}.</div> : null}
      <KpiGrid>
        <Kpi icon={Users} label="Enrolled" value={c.enrolled.length} sub={c.mandatory ? "Mandatory course" : "Optional"} />
        <Kpi icon={CircleCheck} tone="teal" label="Completed" value={finished} sub={c.enrolled.length ? `${Math.round((finished / c.enrolled.length) * 100)}%` : "—"} />
        <Kpi tone="coral" label="Overdue" value={late} sub={c.date ? `Due ${dshort(c.date)}` : "No deadline"} />
        <Kpi tone="gold" label="Length" value={c.hours ? `${c.hours} h` : "—"} sub={c.trainer ?? ""} />
      </KpiGrid>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title={mgr ? "Enrolments" : "My enrolment"} pad={false}>
          <Table
            cols={[{ label: "Person" }, { label: "Status" }, { label: "Date" }, { label: "Certificate" }, { label: "" }]}
            rows={rows.map((e) => {
              const p = people.get(String(e.employeeId)); const cert = certs.get(String(e.employeeId));
              const st = done(e.status) ? <Badge tone="teal">Completed</Badge> : e.status === "in_progress" ? <Badge tone="gold">In progress</Badge> : <Badge tone="gray">Booked</Badge>;
              const act = admin && !done(e.status) ? <form action={setProgress} className="flex items-center gap-2"><input type="hidden" name="id" value={String(c._id)} /><input type="hidden" name="employeeId" value={String(e.employeeId)} /><input type="hidden" name="status" value="completed" /><label className="flex items-center gap-1.5 text-[12.5px]"><input type="checkbox" name="certificate" defaultChecked className="size-3.5 accent-teal" />Certificate</label><Submit small variant="s" pending="…">Mark done</Submit></form> : null;
              return { key: String(e.employeeId), cells: [<Who key="w" name={p?.name ?? "Former staff"} sub={p?.jobTitle} size={30} />, st, e.completedAt ? dshort(e.completedAt) : c.date ? dshort(c.date) : "—", cert ? <Link key="c" href={`/certificates/${cert._id}`}>{cert.number}</Link> : "—", act], phone: { title: p?.name ?? "Former staff", sub: cert ? cert.number : e.completedAt ? dshort(e.completedAt) : "", right: st, meta: act ?? undefined } };
            })}
            empty="No one enrolled yet."
          />
        </Card>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="About this programme"><KV cols={1} items={[["Provider", c.trainer || "—"], ["Length", c.hours ? `${c.hours} hours` : "—"], ["Date", c.date ? dlong(c.date) : "Any time"], ["Certificate", "Completion certificate with a public check number"]]} /></Card>
          {admin ? (
            <Card title="Enrol people" id="enrol">
              <form action={enrol} className="flex flex-col gap-3">
                <input type="hidden" name="id" value={String(c._id)} />
                <div className="field"><label htmlFor="people">People</label><select id="people" name="people" multiple size={6} className="inp h-auto! py-1">{others.map((o) => <option key={String(o._id)} value={String(o._id)}>{o.name}</option>)}</select><span className="hint">Hold Ctrl (or ⌘) to pick more than one</span></div>
                <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" name="everyone" className="size-4 accent-teal" />Everyone not yet enrolled ({others.length})</label>
                <Submit>Enrol</Submit>
              </form>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
