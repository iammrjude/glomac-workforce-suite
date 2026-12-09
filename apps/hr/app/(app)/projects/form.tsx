import { Employee } from "@workforce/db";
import { Card } from "@/components/ui";
import { Submit } from "@/components/client";
import type { Ctx } from "@/lib/session";
import { saveProject } from "./actions";
import { PSTATUS } from "./load";

type P = { _id?: unknown; name?: string | null; client?: string | null; description?: string | null; status?: string | null; departments?: string[]; ownerId?: unknown; start?: Date | null; end?: Date | null; progress?: number | null; budget?: number | null; spent?: number | null; milestones?: Array<{ title?: string | null; due?: Date | null; done?: boolean | null }> };
const d = (x?: Date | null) => (x ? new Date(x).toISOString().slice(0, 10) : "");

/** The add / edit project form (I4 new, I5 edit). */
export async function ProjectForm({ ctx, p }: { ctx: Ctx; p?: P }) {
  const staff = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).sort({ name: 1 }).select("name jobTitle").lean();
  return (
    <form action={saveProject} className="flex flex-col gap-5">
      {p?._id ? <input type="hidden" name="id" value={String(p._id)} /> : null}
      <Card title="Project">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field sm:col-span-2"><label htmlFor="name">Project name</label><input id="name" name="name" required className="inp" defaultValue={p?.name ?? ""} /></div>
          <div className="field"><label htmlFor="client">Client or sponsor</label><input id="client" name="client" className="inp" defaultValue={p?.client ?? ""} placeholder="Internal" /></div>
          <div className="field"><label htmlFor="ownerId">Owner</label><select id="ownerId" name="ownerId" className="inp" defaultValue={p?.ownerId ? String(p.ownerId) : ""}><option value="">Choose…</option>{staff.map((s) => <option key={String(s._id)} value={String(s._id)}>{s.name}{s.jobTitle ? ` · ${s.jobTitle}` : ""}</option>)}</select></div>
          <div className="field"><label htmlFor="status">Status</label><select id="status" name="status" className="inp" defaultValue={p?.status ?? "active"}>{Object.entries(PSTATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="progress">Progress (%)</label><input id="progress" name="progress" type="number" min={0} max={100} className="inp" defaultValue={p?.progress ?? 0} /></div>
          <div className="field"><label htmlFor="start">Start</label><input id="start" name="start" type="date" className="inp" defaultValue={d(p?.start)} /></div>
          <div className="field"><label htmlFor="end">Due</label><input id="end" name="end" type="date" className="inp" defaultValue={d(p?.end)} /></div>
          <fieldset className="sm:col-span-2"><legend className="mb-2 text-[13px] font-semibold text-ink">Departments</legend><div className="flex flex-wrap gap-2">{(ctx.company.departments ?? []).map((dep) => <label key={dep} className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[13px] has-checked:border-teal has-checked:bg-teal-50"><input type="checkbox" name="departments" value={dep} defaultChecked={p?.departments?.includes(dep)} className="accent-teal" />{dep}</label>)}</div></fieldset>
          <div className="field sm:col-span-2"><label htmlFor="description">What it’s for</label><textarea id="description" name="description" rows={3} className="inp" defaultValue={p?.description ?? ""} /></div>
        </div>
      </Card>
      <Card title="Budget and milestones">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field"><label htmlFor="budget">Budget (₦)</label><input id="budget" name="budget" type="number" min={0} step={1000} className="inp" defaultValue={p?.budget ?? 0} /></div>
          <div className="field"><label htmlFor="spent">Spent so far (₦)</label><input id="spent" name="spent" type="number" min={0} step={1000} className="inp" defaultValue={p?.spent ?? 0} /></div>
          <div className="field sm:col-span-2"><label htmlFor="milestones">Milestones, one per line</label><textarea id="milestones" name="milestones" rows={5} className="inp font-mono text-[13px]" defaultValue={(p?.milestones ?? []).map((m) => [m.title, d(m.due), m.done ? "done" : ""].filter(Boolean).join(" | ")).join("\n")} placeholder={"Finance module live | 2026-10-06 | done\nStaff training | 2026-11-30"} /><span className="hint">Name | date (YYYY-MM-DD) | done</span></div>
        </div>
      </Card>
      <Submit className="self-end">{p?._id ? "Save project" : "Create project"}</Submit>
    </form>
  );
}
