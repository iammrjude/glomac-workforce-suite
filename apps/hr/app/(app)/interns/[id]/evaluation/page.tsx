import type { Metadata } from "next";
import { Save, Send } from "lucide-react";
import { Avatar, Card, KV, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { dlong, dshort } from "@/lib/time";
import { saveEvaluation } from "../../actions";
import { loadIntern } from "../../load";
import { FinishSteps } from "../../steps";

export const instant = false;
export const metadata: Metadata = { title: "Final evaluation" };

const SCALE = ["Below", "Developing", "Meets", "Exceeds", "Outstanding"];

/** K2: the mentor's final evaluation, beside the intern's own self-assessment. */
export default async function FinalEvaluationPage({ params }: PageProps<"/interns/[id]/evaluation">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const { id } = await params;
  const { e, cohort, mentor, weeks, signed, att, courses, doneMap } = await loadIntern(ctx, id);
  const criteria = ctx.company.reviewCriteria ?? [];
  const r = (e.evaluation?.ratings ?? {}) as unknown as Record<string, number>;
  const locked = !!e.evaluation?.at || ctx.role === "auditor";
  const vals = Object.values(r);
  return (
    <form action={saveEvaluation} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={id} />
      <PageHead title="Final evaluation" sub={`${e.name} · ${e.jobTitle} · ${cohort?.name ?? ""} · ${dshort(e.startDate)} – ${dshort(e.endDate)}`} crumbs={[{ label: "Evaluations and exit", href: "/interns/evaluations" }, { label: e.name }]} actions={!locked ? <><Submit variant="s" name="intent" value="draft" icon={<Save size={16} aria-hidden />}>Save draft</Submit><Submit name="intent" value="submit" icon={<Send size={16} aria-hidden />}>Submit evaluation</Submit></> : undefined} />
      <FinishSteps id={id} on="evaluation" done={doneMap} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card><div className="flex items-center gap-3"><Avatar name={e.name} size={46} /><div><h2 className="text-[17px]">{e.name}</h2><p className="text-[13px] text-muted">{[e.course, e.school].filter(Boolean).join(" · ")}</p></div></div></Card>
          <Card title={`Over ${weeks} weeks`}><KV cols={1} items={[["Logbooks signed", `${signed} of ${weeks}`], ["Days clocked in", att], ["Training done", `${courses} course${courses === 1 ? "" : "s"}`], ["Rotations", (e.rotations ?? []).map((x) => x.department).join(" → ") || e.department], ["Mentor", mentor?.name ?? "—"]]} /></Card>
          <Card title="Their self-assessment" id="self">{e.selfAssessment?.at ? <><p className="text-[14px] italic">“{e.selfAssessment.workedOn}”</p>{e.selfAssessment.improve ? <p className="mt-2 text-[13px] text-muted">To improve: {e.selfAssessment.improve}</p> : null}<p className="mt-2 text-[12px] text-muted">Submitted {dlong(e.selfAssessment.at)}</p></> : <p className="text-[14px] text-muted">Not submitted yet. The intern fills it in from their app.</p>}</Card>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Ratings" sub={`${e.evaluation?.by ? `By ${e.evaluation.by}` : `Mentor: ${mentor?.name ?? "—"}`} · overall ${vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : "—"}`}>
            <ul className="flex flex-col gap-4">
              {criteria.map((c) => (
                <li key={c} className="grid gap-2 md:grid-cols-[190px_1fr] md:items-center">
                  <input type="hidden" name="key" value={c} />
                  <b className="text-[14px]">{c}</b>
                  <fieldset disabled={locked} className="grid grid-cols-5 gap-1.5"><legend className="sr-only">{c}</legend>{SCALE.map((s, i) => <label key={s} className="cursor-pointer"><input type="radio" name={`r:${c}`} value={i + 1} defaultChecked={r[c] === i + 1} className="peer sr-only" /><span className="flex flex-col items-center rounded-lg border border-[#d5dae1] py-2 text-[12px] peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-teal"><b className="text-[14px]">{i + 1}</b><span className="hidden lg:block">{s}</span></span></label>)}</fieldset>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Comments">
            <div className="flex flex-col gap-3">
              <div className="field"><label htmlFor="strengths">Strengths</label><textarea id="strengths" name="strengths" rows={3} className="inp" defaultValue={e.evaluation?.strengths ?? ""} disabled={locked} /></div>
              <div className="field"><label htmlFor="improve">To work on</label><textarea id="improve" name="improve" rows={3} className="inp" defaultValue={e.evaluation?.improve ?? ""} disabled={locked} /></div>
              <div className="field"><label htmlFor="recommendation">Recommendation</label><select id="recommendation" name="recommendation" className="inp" defaultValue={e.evaluation?.recommendation ?? "Recommend"} disabled={locked}><option>Recommend for hire or graduate programme</option><option>Recommend</option><option>No recommendation</option></select></div>
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}
