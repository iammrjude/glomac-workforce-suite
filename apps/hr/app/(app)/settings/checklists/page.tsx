import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { ChecklistTemplate } from "@workforce/db";
import { Badge, Card, PageHead } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { deleteTemplate, saveChecklistTemplate } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Checklist templates" };

type T = { _id?: unknown; name?: string | null; kind?: string | null; items?: Array<{ label?: string | null; owner?: string | null }> };

function Fields({ t }: { t: T }) {
  const id = String(t._id ?? "new");
  return (
    <form action={saveChecklistTemplate} className="mt-3 flex flex-col gap-3">
      {t._id ? <input type="hidden" name="id" value={String(t._id)} /> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="field"><label htmlFor={`n${id}`}>Name</label><input id={`n${id}`} name="name" className="inp" defaultValue={t.name ?? ""} required /></div>
        <div className="field"><label htmlFor={`k${id}`}>Used for</label><select id={`k${id}`} name="kind" className="inp" defaultValue={t.kind ?? "onboarding"}><option value="onboarding">Joiners (onboarding)</option><option value="offboarding">Leavers (offboarding)</option></select></div>
      </div>
      <div className="field"><label htmlFor={`i${id}`}>Tasks, one per line</label><textarea id={`i${id}`} name="items" rows={6} className="inp font-mono text-[13px]" defaultValue={(t.items ?? []).map((i) => `${i.label} | ${i.owner ?? "HR"}`).join("\n")} placeholder={"Laptop and email | IT\nPension (PFA) and HMO | HR"} /><span className="hint">Write the task, then | and who does it</span></div>
      <Submit small className="self-start">Save checklist</Submit>
    </form>
  );
}

/** L7: reusable onboarding and offboarding checklists. */
export default async function ChecklistTemplatesPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const list = await ChecklistTemplate.find({ companyId: ctx.company._id }).sort({ kind: -1, createdAt: 1 }).lean();
  return (
    <>
      <PageHead title="Checklist templates" sub="Reusable task lists for joiners and leavers" crumbs={[{ label: "Settings" }]} actions={<a href="#new" className="btn bp"><Plus size={16} aria-hidden />New template</a>} />
      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((t) => (
          <Card key={String(t._id)} title={t.name} action={<Badge tone={t.kind === "offboarding" ? "coral" : "teal"}>{t.kind === "offboarding" ? "Leavers" : "Joiners"}</Badge>}>
            <ul className="flex flex-col gap-1.5 text-[14px]">{t.items.map((i, n) => <li key={n} className="flex justify-between gap-3"><span>{i.label}</span><span className="shrink-0 text-[12.5px] text-muted">{i.owner}</span></li>)}</ul>
            <p className="mt-3 text-[12.5px] text-muted">{t.items.length} tasks</p>
            <details className="mt-1"><summary className="cursor-pointer text-[13.5px] font-semibold text-teal">Edit</summary><Fields t={t} />
              <form action={deleteTemplate} className="mt-2"><input type="hidden" name="id" value={String(t._id)} /><input type="hidden" name="kind" value="checklist" /><ConfirmSubmit message={`Delete the “${t.name}” checklist template?`}>Delete template</ConfirmSubmit></form>
            </details>
          </Card>
        ))}
        <Card id="new" title="New template"><Fields t={{}} /></Card>
      </div>
    </>
  );
}
