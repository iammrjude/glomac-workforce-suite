import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UserRound } from "lucide-react";
import { Application, Employee, Interview, Job } from "@workforce/db";
import { Avatar, Badge, Card, LinkBtn, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { idOrNull } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { dshort, tshort } from "@/lib/time";
import { submitScorecard } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Interview scorecard" };

const CRITERIA: Array<[string, string]> = [["Track record", "Wins, targets met, results"], ["Role knowledge", "Knows the work and the industry"], ["Communication", "Clear, confident, listens"], ["Culture fit", "Owns problems, works with others"]];

/** F6: score a candidate after an interview. */
export default async function ScorecardPage({ params }: PageProps<"/hiring/interviews/[id]">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const oid = idOrNull((await params).id);
  const iv = oid ? await Interview.findOne({ _id: oid, companyId: ctx.company._id }).lean() : null;
  if (!iv) notFound();
  const a = await Application.findById(iv.applicationId).lean();
  const job = a?.jobId ? await Job.findById(a.jobId).select("title").lean() : null;
  const panel = await Employee.find({ _id: { $in: iv.panel } }).select("name jobTitle").lean();
  const me = ctx.employee?.name ?? ctx.user.name;
  const mine = iv.scorecards.find((s) => s.by === me);
  const r = (mine?.ratings ?? {}) as unknown as Record<string, number>;
  const canScore = ctx.role !== "auditor";
  return (
    <>
      <PageHead title="Interview scorecard" sub={`${job?.title ?? ""} · ${iv.kind}, ${dshort(iv.at)}, ${tshort(iv.at)}`} crumbs={[{ label: "Interviews", href: "/hiring/interviews" }, { label: "Scorecard" }]} actions={a ? <LinkBtn href={`/hiring/candidates/${a._id}`} icon={UserRound}>Candidate profile</LinkBtn> : undefined} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <div className="flex items-center gap-3"><Avatar name={a?.name ?? "?"} size={46} /><div className="min-w-0"><h2 className="text-[18px]">{a?.name}</h2><p className="text-[13px] text-muted">{[a?.experience, a?.location].filter(Boolean).join(" · ") || a?.email}</p></div></div>
            {a?.cvName ? <p className="mt-3 text-[13px] text-muted">CV: {a.cvName}</p> : null}
          </Card>
          <Card title="Panel">
            <ul className="list">
              {panel.map((p) => { const s = iv.scorecards.find((c) => c.by === p.name); return <li key={String(p._id)} className="justify-between"><span className="flex items-center gap-2.5"><Avatar name={p.name} size={30} /><span><b className="block text-[14px]">{p.name}{p.name === me ? " (you)" : ""}</b><span className="text-[12px] text-muted">{p.jobTitle}</span></span></span><Badge tone={s ? "teal" : "gray"}>{s ? `Submitted ${s.average?.toFixed(1)}` : "Not started"}</Badge></li>; })}
              {iv.scorecards.filter((s) => !panel.some((p) => p.name === s.by)).map((s, i) => <li key={`x${i}`} className="justify-between"><b className="text-[14px]">{s.by}</b><Badge tone="teal">Submitted {s.average?.toFixed(1)}</Badge></li>)}
            </ul>
          </Card>
        </div>
        {canScore ? (
          <form action={submitScorecard} className="card flex flex-col gap-4">
            <input type="hidden" name="id" value={String(iv._id)} />
            <h2>Your ratings</h2>
            {CRITERIA.map(([c, hint]) => (
              <fieldset key={c} className="flex flex-col gap-2 border-t border-line pt-4 first-of-type:border-t-0 first-of-type:pt-0 sm:flex-row sm:items-center sm:justify-between">
                <input type="hidden" name="criterion" value={c} />
                <legend className="sr-only">{c}</legend>
                <span><b className="block text-[14px]">{c}</b><span className="text-[12.5px] text-muted">{hint}</span></span>
                <span className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => <label key={n} className="cursor-pointer"><input type="radio" name={`r:${c}`} value={n} required defaultChecked={r[c] === n} className="peer sr-only" /><span className="grid size-10 place-items-center rounded-lg border border-[#d5dae1] text-[14px] font-semibold peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-teal">{n}</span></label>)}
                </span>
              </fieldset>
            ))}
            <div className="field"><label htmlFor="recommendation">Recommendation</label><select id="recommendation" name="recommendation" className="inp" defaultValue={mine?.recommendation ?? "Hire"}><option>Strong hire</option><option>Hire</option><option>Not sure</option><option>Do not hire</option></select></div>
            <div className="field"><label htmlFor="notes">Notes</label><textarea id="notes" name="notes" rows={4} className="inp" defaultValue={mine?.notes ?? ""} placeholder="What stood out? Anything to check?" /></div>
            <Submit className="self-end">{mine ? "Update scorecard" : "Submit scorecard"}</Submit>
          </form>
        ) : <Card><p className="text-[14px] text-muted">Read-only access.</p></Card>}
      </div>
    </>
  );
}
