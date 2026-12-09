import type { Metadata } from "next";
import Link from "next/link";
import { Cohort, Employee } from "@workforce/db";
import { Avatar, Card, Chips, cn, Empty, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { sp, weekOf } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { dshort } from "@/lib/time";
import { saveRotations } from "../actions";
import { InternTabs } from "../tabs";

export const instant = false;
export const metadata: Metadata = { title: "Rotations" };

const COLORS = ["#2a9d8f", "#3d5a80", "#e9b949", "#c2502f", "#7b5ea7", "#4f8a4b"];

/** J7: each intern's plan of departments and mentors, week by week. */
export default async function RotationsPage({ searchParams }: PageProps<"/interns/rotations">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const q = await searchParams;
  const cid = ctx.company._id;
  const cohorts = await Cohort.find({ companyId: cid, status: { $ne: "done" } }).sort({ start: 1 }).lean();
  const cohort = cohorts.find((c) => String(c._id) === sp(q.cohort)) ?? cohorts.find((c) => c.status === "active") ?? cohorts[0];
  const edit = sp(q.edit);
  const interns = cohort ? await Employee.find({ companyId: cid, cohortId: cohort._id, status: { $ne: "exited" } }).sort({ name: 1 }).lean() : [];
  const staff = await Employee.find({ companyId: cid, status: { $ne: "exited" }, staffType: { $nin: ["intern", "nysc", "casual"] } }).select("name").sort({ name: 1 }).lean();
  const names = new Map(staff.map((s) => [String(s._id), s.name]));
  const weeks = cohort?.weeks ?? 24;
  const now = cohort ? Math.min(weeks, weekOf(cohort.start)) : 0;
  const depts = [...new Set(interns.flatMap((i) => (i.rotations ?? []).map((r) => r.department ?? "")))];
  const color = (d: string) => COLORS[Math.max(0, depts.indexOf(d)) % COLORS.length];
  const admin = ctx.role === "owner" || ctx.role === "hr";
  const editing = interns.find((i) => String(i._id) === edit);
  return (
    <>
      <PageHead title="Rotations" sub={cohort ? `${cohort.name} · ${dshort(cohort.start)} – ${dshort(cohort.end)} · ${weeks} weeks` : "No cohorts yet"} />
      <InternTabs on="rotations" />
      <Chips label="Cohorts" items={cohorts.map((c) => ({ label: c.name, href: `/interns/rotations?cohort=${c._id}`, on: cohort && String(c._id) === String(cohort._id) }))} />
      {!interns.length ? <Empty title="No one in this cohort yet" text="Rotations show once interns join the cohort." /> : (
        <Card title="Cohort plan" sub="Each bar is one intern. The mentor changes with each department.">
          <div className="-mx-1 overflow-x-auto px-1">
            <div className="min-w-190">
              <div className="relative ml-50 h-6 text-[11px] text-muted">{Array.from({ length: Math.ceil(weeks / 4) }, (_, i) => i * 4 + 1).map((w) => <span key={w} className="absolute" style={{ left: `${((w - 1) / weeks) * 100}%` }}>W{w}</span>)}{now ? <span className="absolute -top-0.5 font-semibold text-coral" style={{ left: `${((now - 1) / weeks) * 100}%` }}>▼ W{now}</span> : null}</div>
              <ul className="flex flex-col gap-2.5">
                {interns.map((i) => (
                  <li key={String(i._id)} className="flex items-center gap-3">
                    <span className="flex w-47 flex-none items-center gap-2"><Avatar name={i.name} size={28} /><span className="min-w-0"><Link href={`/interns/logbooks/${i._id}`} className="block truncate text-[13px] font-semibold">{i.name}</Link>{admin ? <Link href={`/interns/rotations?cohort=${cohort?._id}&edit=${i._id}#edit`} scroll={false} className="text-[11.5px]">Edit plan</Link> : null}</span></span>
                    <div className="relative h-9 flex-1 rounded-lg bg-[#eef0f3]">
                      {(i.rotations?.length ? i.rotations : [{ department: i.department, startWeek: 1, endWeek: weeks, mentorId: i.mentorId }]).map((r, k) => (
                        <span key={k} title={`${r.department} · weeks ${r.startWeek}–${r.endWeek}${r.mentorId ? ` · ${names.get(String(r.mentorId))}` : ""}`} className="absolute inset-y-1 flex items-center overflow-hidden rounded-md px-2 text-[11.5px] font-semibold whitespace-nowrap text-white" style={{ left: `${(((r.startWeek ?? 1) - 1) / weeks) * 100}%`, width: `${(((r.endWeek ?? weeks) - (r.startWeek ?? 1) + 1) / weeks) * 100}%`, background: color(r.department ?? "") }}>{r.department} · {(r.endWeek ?? weeks) - (r.startWeek ?? 1) + 1} wk</span>
                      ))}
                      {now ? <span className="absolute inset-y-0 w-0.5 bg-coral" style={{ left: `${((now - 0.5) / weeks) * 100}%` }} aria-hidden /> : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      )}
      {editing ? (
        <Card title={`Plan for ${editing.name}`} id="edit">
          <form action={saveRotations} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={String(editing._id)} />
            {[...(editing.rotations ?? []), {}, {}].slice(0, Math.max(3, (editing.rotations?.length ?? 0) + 1)).map((r, k) => {
              const rr = r as { department?: string; mentorId?: unknown; startWeek?: number; endWeek?: number };
              return (
                <div key={k} className={cn("grid gap-2 sm:grid-cols-[1.2fr_1.2fr_90px_90px]")}>
                  <label><span className="sr-only">Department {k + 1}</span><select name="dept" className="inp" defaultValue={rr.department ?? ""}><option value="">—</option>{(ctx.company.departments ?? []).map((d) => <option key={d}>{d}</option>)}</select></label>
                  <label><span className="sr-only">Mentor {k + 1}</span><select name="mentor" className="inp" defaultValue={rr.mentorId ? String(rr.mentorId) : ""}><option value="">Mentor</option>{staff.map((s) => <option key={String(s._id)} value={String(s._id)}>{s.name}</option>)}</select></label>
                  <label><span className="sr-only">From week</span><input name="from" type="number" min={1} max={weeks} placeholder="From wk" className="inp" defaultValue={rr.startWeek ?? ""} /></label>
                  <label><span className="sr-only">To week</span><input name="to" type="number" min={1} max={weeks} placeholder="To wk" className="inp" defaultValue={rr.endWeek ?? ""} /></label>
                </div>
              );
            })}
            <div className="flex gap-2.5"><Submit>Save plan</Submit><Link href={`/interns/rotations?cohort=${cohort?._id}`} className="btn bs">Cancel</Link></div>
          </form>
        </Card>
      ) : null}
    </>
  );
}
