import type { Metadata } from "next";
import { Check, ClipboardList } from "lucide-react";
import { Checklist, ChecklistTemplate, Employee } from "@workforce/db";
import { Avatar, Badge, Bar, Card, cn, Empty, LinkBtn, PageHead, Tabs } from "@/components/ui";
import { Submit } from "@/components/client";
import { sp, staffLabel } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { dshort } from "@/lib/time";
import { startChecklist, toggleChecklistItem } from "../people/actions";

export const instant = false;
export const metadata: Metadata = { title: "Onboarding and offboarding" };

/** E7: checklists for people joining and leaving. */
export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const show = sp((await searchParams).show) === "done" ? "done" : "open";
  const cid = ctx.company._id;
  const [lists, templates, people] = await Promise.all([
    Checklist.find({ companyId: cid }).sort({ createdAt: -1 }).limit(60).lean(),
    ChecklistTemplate.find({ companyId: cid }).lean(),
    Employee.find({ companyId: cid, status: { $ne: "exited" } }).select("name").sort({ name: 1 }).lean(),
  ]);
  const emp = new Map((await Employee.find({ _id: { $in: lists.map((l) => l.employeeId) } }).lean()).map((e) => [String(e._id), e]));
  const withPct = lists.map((l) => ({ l, done: l.items.filter((i) => i.done).length, total: l.items.length }));
  const open = withPct.filter((x) => x.done < x.total), finished = withPct.filter((x) => x.total && x.done === x.total);
  const shown = show === "done" ? finished : open;
  const canEdit = ctx.role !== "auditor";
  return (
    <>
      <PageHead title="Onboarding and offboarding" sub="Checklists for people joining and leaving" actions={ctx.role === "owner" || ctx.role === "hr" ? <LinkBtn href="/settings/checklists">Templates</LinkBtn> : undefined} />
      <Tabs items={[{ label: "In progress", href: "/onboarding", on: show === "open", count: open.length }, { label: "Completed", href: "/onboarding?show=done", on: show === "done", count: finished.length }]} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        {shown.length ? (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {shown.map(({ l, done, total }) => {
              const e = emp.get(String(l.employeeId));
              const leaving = /off|exit|leav|end/i.test(l.name ?? "");
              const pct = total ? Math.round((done / total) * 100) : 0;
              return (
                <article key={String(l._id)} className="card flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <Avatar name={e?.name ?? "?"} size={40} />
                    <div className="min-w-0 flex-1"><h3 className="truncate text-[15px]">{e?.name ?? "Former staff"}</h3><p className="text-[12.5px] text-muted">{leaving ? "Leaving" : "Joining"} · {e?.jobTitle || staffLabel(e?.staffType)}{e?.startDate && !leaving ? ` · starts ${dshort(e.startDate)}` : ""}{e?.endDate && leaving ? ` · ends ${dshort(e.endDate)}` : ""}</p></div>
                  </div>
                  <div className="flex items-center gap-3"><Badge tone={leaving ? "coral" : "teal"}>{l.name}</Badge><Bar value={pct} className="flex-1" label={`${l.name} progress`} /><b className="text-[13px] tabular-nums">{pct}%</b></div>
                  <ul className="flex flex-col gap-1">
                    {l.items.map((it, i) => (
                      <li key={i}>
                        <form action={toggleChecklistItem} className="flex items-center gap-2.5 rounded-lg px-1 py-1.5 hover:bg-surface">
                          <input type="hidden" name="id" value={String(l._id)} /><input type="hidden" name="i" value={i} /><input type="hidden" name="back" value={show === "done" ? "/onboarding?show=done" : "/onboarding"} />
                          <button type="submit" disabled={!canEdit} aria-label={`${it.done ? "Untick" : "Tick"} ${it.label}`} className={cn("grid size-5 flex-none place-items-center rounded border-2", it.done ? "border-teal bg-teal text-white" : "border-[#c3cad5] bg-white")}>{it.done ? <Check size={12} aria-hidden /> : null}</button>
                          <span className={cn("min-w-0 flex-1 text-[13.5px]", it.done && "text-muted line-through")}>{it.label}</span>
                          <span className="flex-none text-[12px] text-muted">{it.owner}</span>
                        </form>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        ) : <Empty icon={ClipboardList} title={show === "done" ? "No finished checklists yet" : "Nothing in progress"} text="Checklists start when you add someone, or start one here." />}
        {ctx.role === "owner" || ctx.role === "hr" ? (
          <Card title="Start a checklist">
            <form action={startChecklist} className="flex flex-col gap-3">
              <div className="field"><label htmlFor="employeeId">Person</label><select id="employeeId" name="employeeId" className="inp" required defaultValue=""><option value="" disabled>Choose a person</option>{people.map((p) => <option key={String(p._id)} value={String(p._id)}>{p.name}</option>)}</select></div>
              <div className="field"><label htmlFor="templateId">Checklist</label><select id="templateId" name="templateId" className="inp" required defaultValue=""><option value="" disabled>Choose a checklist</option>{templates.map((t) => <option key={String(t._id)} value={String(t._id)}>{t.name}</option>)}</select></div>
              <Submit>Start checklist</Submit>
            </form>
          </Card>
        ) : null}
      </div>
    </>
  );
}
