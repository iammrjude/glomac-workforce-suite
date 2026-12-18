// apps/hr/app/(app)/goals/page.tsx
import type { Metadata } from "next";
import { Flag, Target, TrendingUp, TriangleAlert } from "lucide-react";
import { Employee, Goal } from "@workforce/db";
import { Badge, Bar, Card, Kpi, KpiGrid, PageHead, Table, Tabs, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { nowMs, sp, statusOf, teamIds } from "@/lib/data";
import { getCtx, isStaffLike } from "@/lib/session";
import { dshort } from "@/lib/time";
import { createGoal, updateGoal } from "../performance/actions";

export const instant = false;
export const metadata: Metadata = { title: "Goals and KPIs" };

/** H3: targets, progress and who is behind. */
export default async function GoalsPage({ searchParams }: PageProps<"/goals">) {
  const ctx = await getCtx();
  const cid = ctx.company._id;
  const staff = isStaffLike(ctx.role);
  const show = staff ? "mine" : sp((await searchParams).show) || (ctx.role === "manager" ? "team" : "all");
  const team = await teamIds(ctx);
  const filter: Record<string, unknown> = { companyId: cid };
  if (show === "mine") filter.employeeId = ctx.employee?._id ?? null;
  else if (show === "team" || team) filter.employeeId = { $in: team ?? [] };
  const goals = await Goal.find(filter).sort({ status: 1, due: 1 }).limit(200).lean();
  const people = new Map((await Employee.find({ _id: { $in: goals.map((g) => g.employeeId) } }).select("name jobTitle").lean()).map((p) => [String(p._id), p]));
  const choices = staff ? [] : await Employee.find({ companyId: cid, status: { $ne: "exited" }, ...(team ? { _id: { $in: team } } : {}) }).select("name").sort({ name: 1 }).lean();
  const onTrack = goals.filter((g) => g.status !== "at_risk").length;
  const risk = goals.filter((g) => g.status === "at_risk");
  const back = `/goals${show ? `?show=${show}` : ""}`;
  return (
    <>
      <PageHead title="Goals and KPIs" sub="Set targets, track progress, and talk about them in reviews" crumbs={[{ label: "Performance" }]} />
      {!staff ? <Tabs items={[{ label: "My goals", href: "/goals?show=mine", on: show === "mine" }, { label: "My team", href: "/goals?show=team", on: show === "team" }, ...(ctx.role !== "manager" ? [{ label: "Everyone", href: "/goals?show=all", on: show === "all" }] : [])]} /> : null}
      <KpiGrid>
        <Kpi icon={Target} label="Goals set" value={goals.length} sub={`For ${people.size} ${people.size === 1 ? "person" : "people"}`} />
        <Kpi icon={TrendingUp} tone="teal" label="On track or done" value={goals.length ? `${Math.round((onTrack / goals.length) * 100)}%` : "—"} sub={`${goals.filter((g) => g.status === "done").length} done`} />
        <Kpi icon={TriangleAlert} tone="coral" label="At risk or behind" value={risk.length} sub="Discuss in reviews" />
        <Kpi icon={Flag} tone="gold" label="Due in 30 days" value={goals.filter((g) => g.status !== "done" && g.due && new Date(g.due).getTime() < nowMs() + 30 * 864e5).length} sub="Not finished yet" />
      </KpiGrid>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Table
          caption="Goals"
          cols={[{ label: "Owner" }, { label: "Goal" }, { label: "Progress" }, { label: "Status" }, { label: "Update", hide: "lg" }]}
          rows={goals.map((g) => {
            const p = people.get(String(g.employeeId)); const [st, tone] = statusOf(g.status);
            const editable = ctx.role !== "auditor";
            const form = editable ? <form action={updateGoal} className="flex items-center gap-1.5"><input type="hidden" name="id" value={String(g._id)} /><input type="hidden" name="back" value={back} /><label><span className="sr-only">Progress for {g.title}</span><input name="progress" type="number" min={0} max={100} defaultValue={g.progress} className="inp h-8! w-16 text-[13px]" /></label><label><span className="sr-only">Status</span><select name="status" defaultValue={g.status} className="inp h-8! w-28 text-[13px]"><option value="on_track">On track</option><option value="at_risk">At risk</option><option value="done">Done</option></select></label><Submit small variant="s" pending="…">Save</Submit></form> : null;
            return { key: String(g._id), cells: [<Who key="w" name={p?.name ?? "—"} size={28} />, <span key="g"><b className="block text-[14px] font-semibold">{g.title}</b>{g.due ? <span className="text-[12.5px] text-muted">By {dshort(g.due)}</span> : null}</span>, <span key="p" className="flex items-center gap-2.5"><Bar value={g.progress} className="w-24" label={g.title} tone={g.status === "at_risk" ? "coral" : undefined} /><span className="text-[13px] tabular-nums">{g.progress}%</span></span>, <Badge key="s" tone={tone}>{st}</Badge>, form], phone: { title: g.title, sub: `${p?.name ?? ""} · ${g.progress}%`, right: <Badge tone={tone}>{st}</Badge>, meta: form ?? undefined } };
          })}
          empty="No goals yet."
        />
        {ctx.role !== "auditor" ? (
          <Card title="New goal">
            <form action={createGoal} className="flex flex-col gap-3">
              <input type="hidden" name="back" value={back} />
              {!staff ? <div className="field"><label htmlFor="employeeId">For</label><select id="employeeId" name="employeeId" className="inp" defaultValue={String(ctx.employee?._id ?? "")}>{ctx.employee ? <option value={String(ctx.employee._id)}>Me</option> : null}{choices.filter((c) => String(c._id) !== String(ctx.employee?._id)).map((c) => <option key={String(c._id)} value={String(c._id)}>{c.name}</option>)}</select></div> : null}
              <div className="field"><label htmlFor="title">Goal</label><input id="title" name="title" required className="inp" placeholder="e.g. Sign 15 new distributors" /></div>
              <div className="field"><label htmlFor="due">Due</label><input id="due" name="due" type="date" className="inp" /></div>
              <Submit>Add goal</Submit>
            </form>
          </Card>
        ) : null}
      </div>
    </>
  );
}
