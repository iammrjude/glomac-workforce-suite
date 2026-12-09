import type { Metadata } from "next";
import { Send } from "lucide-react";
import { Cohort, Employee } from "@workforce/db";
import { Card, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireEmployee } from "@/lib/session";
import { dlong } from "@/lib/time";
import { saveSelfAssessment } from "../../interns/actions";

export const instant = false;
export const metadata: Metadata = { title: "My final self-assessment" };

/** K3: the intern's final self-assessment. */
export default async function SelfAssessmentPage() {
  const ctx = await requireEmployee();
  const e = ctx.employee;
  const [cohort, mentor] = await Promise.all([e.cohortId ? Cohort.findById(e.cohortId).lean() : null, e.mentorId ? Employee.findById(e.mentorId).select("name").lean() : null]);
  const s = e.selfAssessment;
  const r = (s?.ratings ?? {}) as unknown as Record<string, number>;
  const done = !!s?.at;
  const items: Array<[string, string]> = [["mentor", `My mentor${mentor ? `, ${mentor.name}` : ""}`], ["learned", "What I learned"], ["treated", "How I was treated"], ["recommend", `Would recommend ${ctx.company.name.split(" ")[0]} to other students`]];
  return (
    <form action={saveSelfAssessment} className="flex flex-col gap-5">
      <PageHead title="My final self-assessment" sub={`${cohort?.name ?? "Your programme"}${e.endDate ? ` · due ${dlong(e.endDate)}` : ""}`} actions={!done ? <Submit icon={<Send size={16} aria-hidden />}>Submit</Submit> : undefined} />
      {done ? <div className="note teal">Submitted on {dlong(s!.at)}. Thank you!</div> : null}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card title="About your internship">
          <div className="flex flex-col gap-4">
            <div className="field"><label htmlFor="workedOn">What did you work on?</label><textarea id="workedOn" name="workedOn" rows={4} required className="inp" defaultValue={s?.workedOn ?? ""} disabled={done} /></div>
            <div className="field"><label htmlFor="skills">What skills did you gain?</label><textarea id="skills" name="skills" rows={3} className="inp" defaultValue={s?.skills ?? ""} disabled={done} /></div>
            <div className="field"><label htmlFor="improve">What could {ctx.company.name.split(" ")[0]} do better for interns?</label><textarea id="improve" name="improve" rows={3} className="inp" defaultValue={s?.improve ?? ""} disabled={done} /></div>
          </div>
        </Card>
        <Card title="Rate your experience">
          <ul className="flex flex-col gap-4">
            {items.map(([k, label]) => (
              <li key={k}>
                <input type="hidden" name="key" value={k} />
                <fieldset disabled={done}><legend className="mb-2 text-[14px] font-semibold">{label}</legend>
                  <div className="grid grid-cols-5 gap-1.5">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="cursor-pointer"><input type="radio" name={`r:${k}`} value={n} defaultChecked={r[k] === n} className="peer sr-only" /><span className="grid h-10 place-items-center rounded-lg border border-[#d5dae1] text-[14px] font-semibold peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-teal">{n}</span></label>)}</div>
                </fieldset>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </form>
  );
}
