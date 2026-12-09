import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, Pencil } from "lucide-react";
import { Employee, Project } from "@workforce/db";
import { Badge, Card, cn, Kpi, KpiGrid, LinkBtn, PageHead, Table, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { idOrNull, nairaShort, nowMs } from "@/lib/data";
import { getCtx } from "@/lib/session";
import { dshort } from "@/lib/time";
import { removeMember, setMember, toggleMilestone } from "../actions";
import { loads, PSTATUS, visibleProjects } from "../load";

export const instant = false;
export const metadata: Metadata = { title: "Project" };

/** I5: one project, its team and milestones. */
export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const ctx = await getCtx();
  const id = idOrNull((await params).id);
  const p = id ? await Project.findOne({ _id: id, companyId: ctx.company._id }).lean() : null;
  if (!p) notFound();
  const visible = await visibleProjects(ctx);
  if (!visible.some((v) => String(v._id) === String(p._id))) notFound();
  const staff = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).sort({ name: 1 }).select("name jobTitle staffType").lean();
  const byId = new Map(staff.map((s) => [String(s._id), s]));
  const owner = p.ownerId ? (await Employee.findById(p.ownerId).select("name").lean())?.name : undefined;
  const edit = ["owner", "hr", "manager"].includes(ctx.role);
  const load = loads(visible);
  const [label, tone] = PSTATUS[p.status ?? "active"]!;
  const left = p.end ? Math.ceil((+new Date(p.end) - nowMs()) / 864e5) : null;
  const fte = p.members.reduce((s, m) => s + (m.percent ?? 0), 0) / 100;
  const d = (x?: Date | null) => (x ? new Date(x).toISOString().slice(0, 10) : "");
  return (
    <>
      <PageHead title={p.name} sub={[p.departments?.join(" · ") || p.client, owner ? `owner ${owner}` : ""].filter(Boolean).join(" · ")} crumbs={[{ label: "Projects", href: "/projects" }]} actions={edit ? <><LinkBtn href={`/projects/${p._id}/edit`} icon={Pencil}>Edit</LinkBtn><a href="#add" className="btn bp">Add person</a></> : null} />
      <KpiGrid>
        <Kpi label="Status" value={<Badge tone={tone}>{label}</Badge>} sub={`${p.progress ?? 0}% complete`} />
        <Kpi label="Due" value={dshort(p.end)} sub={left === null ? "No end date" : left >= 0 ? `${left} days left` : `${-left} days late`} tone={left !== null && left < 0 && p.status !== "done" ? "coral" : "teal"} />
        <Kpi label="People" value={p.members.length} sub={`${fte.toFixed(1)} full-time equivalents`} tone="navy" />
        <Kpi label="Budget" value={p.budget ? nairaShort(p.budget) : "—"} sub={p.budget ? `${nairaShort(p.spent)} spent` : "No budget set"} tone="gold" />
      </KpiGrid>
      {p.description ? <Card><p className="text-[14.5px] text-[#3a4456]">{p.description}</p></Card> : null}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card pad={false} title="Team">
          <Table caption="Team" empty="No one on this project yet."
            cols={[{ label: "Person" }, { label: "Role", hide: "md" }, { label: "Time", num: true }, { label: "Dates", hide: "lg" }, ...(edit ? [{ label: "" }] : [])]}
            rows={p.members.map((m) => {
              const s = byId.get(String(m.employeeId));
              const total = load.get(String(m.employeeId)) ?? 0;
              const time = <span className={cn("font-semibold", total > 100 && "text-coral")} title={`${total}% across all projects`}>{m.percent}%{total > 100 ? ` · ${total}% total` : ""}</span>;
              const act = edit ? <form action={removeMember}><input type="hidden" name="id" value={String(p._id)} /><input type="hidden" name="employeeId" value={String(m.employeeId)} /><Submit small variant="s">Remove</Submit></form> : null;
              return { key: String(m.employeeId), cells: [<Who key="w" name={s?.name ?? "Former staff"} sub={s?.jobTitle} href={s ? `/people/${m.employeeId}` : undefined} />, m.role, time, `${dshort(m.start ?? p.start)} – ${dshort(m.end ?? p.end)}`, ...(edit ? [act] : [])], phone: { title: s?.name ?? "Former staff", sub: `${m.role} · ${m.percent}%${total > 100 ? ` (${total}% total)` : ""}`, meta: act } };
            })} />
          {edit ? (
            <form id="add" action={setMember} className="grid gap-3 border-t border-line p-5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_90px_auto] lg:items-end">
              <input type="hidden" name="id" value={String(p._id)} />
              <div className="field"><label htmlFor="employeeId">Add or change a person</label><select id="employeeId" name="employeeId" required className="inp" defaultValue=""><option value="" disabled>Choose…</option>{staff.map((s) => <option key={String(s._id)} value={String(s._id)}>{s.name} ({load.get(String(s._id)) ?? 0}% booked)</option>)}</select></div>
              <div className="field"><label htmlFor="role">Role</label><input id="role" name="role" className="inp" placeholder="e.g. QA" /></div>
              <div className="field"><label htmlFor="percent">Time %</label><input id="percent" name="percent" type="number" min={5} max={100} step={5} defaultValue={20} className="inp" /></div>
              <input type="hidden" name="start" value={d(p.start)} /><input type="hidden" name="end" value={d(p.end)} />
              <Submit>Save</Submit>
            </form>
          ) : null}
        </Card>
        <Card title="Milestones">
          {p.milestones?.length ? (
            <ol className="list">
              {p.milestones.map((m, i) => (
                <li key={i} className="justify-between">
                  <span className="flex items-center gap-3">
                    {edit ? <form action={toggleMilestone}><input type="hidden" name="id" value={String(p._id)} /><input type="hidden" name="i" value={i} /><button aria-label={m.done ? `Reopen ${m.title}` : `Tick off ${m.title}`} className={cn("grid size-6 place-items-center rounded-full border", m.done ? "border-teal bg-teal text-white" : "border-[#c3cad5] bg-white")}>{m.done ? <Check size={14} aria-hidden /> : null}</button></form> : <span className={cn("grid size-6 place-items-center rounded-full border", m.done ? "border-teal bg-teal text-white" : "border-[#c3cad5]")}>{m.done ? <Check size={14} aria-hidden /> : null}</span>}
                    <span className={cn("text-[14px]", m.done && "text-muted line-through")}>{m.title}</span>
                  </span>
                  <span className="text-[12.5px] text-muted">{m.due ? dshort(m.due) : ""}</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-[14px] text-muted">No milestones yet.{edit ? " Add them from Edit." : ""}</p>}
        </Card>
      </div>
    </>
  );
}
