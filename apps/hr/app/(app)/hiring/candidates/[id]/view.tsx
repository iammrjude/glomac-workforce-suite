import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRightLeft, CalendarPlus, FileText, Send, X } from "lucide-react";
import { Application, Interview, Job, Offer } from "@workforce/db";
import { Avatar, Badge, Card, cn, KV, LinkBtn } from "@/components/ui";
import { Submit } from "@/components/client";
import { idOrNull, naira, STAGE_LABEL, STAGE_TONE } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { dlong, dshort, tshort } from "@/lib/time";
import { addNote, createOffer, moveCandidate } from "../../actions";

const FLOW = ["applied", "screening", "interview", "offer", "hired"];

/** F4: one candidate: stage, scorecards, offer, CV and notes. */
export async function CandidateView({ ctx, id }: { ctx: Ctx; id: string }) {
  const oid = idOrNull(id);
  const a = oid ? await Application.findOne({ _id: oid, companyId: ctx.company._id }).lean() : null;
  if (!a) notFound();
  const [job, ivs, offer] = await Promise.all([
    a.jobId ? Job.findById(a.jobId).lean() : null,
    Interview.find({ applicationId: a._id }).sort({ at: -1 }).lean(),
    Offer.findOne({ applicationId: a._id }).sort({ createdAt: -1 }).lean(),
  ]);
  if (a.isInternship) notFound();
  const cards = ivs.flatMap((i) => i.scorecards);
  const crit = [...new Set(cards.flatMap((c) => Object.keys((c.ratings as unknown as Record<string, number>) ?? {})))];
  const avg = (k?: string) => { const v = cards.map((c) => (k ? Number((c.ratings as unknown as Record<string, number>)?.[k]) : c.average ?? 0)).filter((x) => x > 0); return v.length ? (v.reduce((s, x) => s + x, 0) / v.length).toFixed(1) : "—"; };
  const idx = FLOW.indexOf(a.stage);
  const canEdit = ctx.role !== "auditor";
  const hr = ctx.role === "owner" || ctx.role === "hr";
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-[13px] text-muted"><Link href="/hiring/pipeline" className="text-muted no-underline hover:text-navy">Hiring</Link> / {job ? <Link href={`/hiring/pipeline?job=${job._id}`} className="text-muted no-underline hover:text-navy">{job.title}</Link> : "Candidates"} / {a.name}</nav>
      <section className="card flex flex-col gap-4">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={a.name} size={60} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h1>{a.name}</h1><Badge tone={STAGE_TONE[a.stage] ?? "gray"}>{STAGE_LABEL[a.stage] ?? a.stage}</Badge></div>
            <p className="mt-1 text-[14px] text-muted">Applied for {job?.title ?? "a role"}{a.experience ? ` · ${a.experience}` : ""} · {a.source}</p>
            <p className="mt-1 flex flex-wrap gap-x-4 text-[13px] text-muted"><a href={`mailto:${a.email}`}>{a.email}</a>{a.phone ? <span>{a.phone}</span> : null}{a.location ? <span>{a.location}</span> : null}</p>
          </div>
          {canEdit ? (
            <div className="flex flex-wrap gap-2.5">
              {a.stage !== "rejected" && a.stage !== "hired" ? <form action={moveCandidate}><input type="hidden" name="id" value={String(a._id)} /><input type="hidden" name="stage" value="rejected" /><input type="hidden" name="back" value={`/hiring/candidates/${a._id}`} /><Submit variant="d" icon={<X size={16} aria-hidden />}>Reject</Submit></form> : null}
              <LinkBtn href={`/hiring/candidates/${a._id}/move`} icon={a.stage === "screening" ? CalendarPlus : ArrowRightLeft}>{a.stage === "screening" ? "Schedule" : "Move"}</LinkBtn>
              {hr && (a.stage === "interview" || a.stage === "offer") && (!offer || offer.status === "draft") ? <LinkBtn variant="p" href={`/hiring/candidates/${a._id}?offer=1#offer`} icon={Send}>{offer ? "Edit offer" : "Make offer"}</LinkBtn> : null}
            </div>
          ) : null}
        </div>
        <ol className="grid grid-cols-5 gap-1.5" aria-label="Stage">
          {FLOW.map((s, i) => <li key={s} className={cn("rounded-md py-1.5 text-center text-[12px] font-semibold", a.stage === "rejected" ? "bg-[#eef0f3] text-muted" : i < idx ? "bg-teal-50 text-teal" : i === idx ? "bg-navy text-white" : "bg-[#eef0f3] text-muted")}>{STAGE_LABEL[s]}</li>)}
        </ol>
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Interview scorecards">
            {cards.length ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div className="rounded-[10px] bg-navy p-3 text-white"><div className="text-[12px] text-[#c9d2e3]">Average</div><b className="font-display text-[24px]">{avg()}</b></div>
                  {crit.slice(0, 4).map((c) => <div key={c} className="rounded-[10px] bg-surface p-3"><div className="truncate text-[12px] text-muted">{c}</div><b className="font-display text-[20px] text-navy">{avg(c)}</b></div>)}
                </div>
                <ul className="list mt-4">
                  {cards.map((c, i) => <li key={i} className="flex-col items-start! gap-1"><span className="flex w-full items-center justify-between"><b className="text-[14px]">{c.by}</b><b className="text-[14px] tabular-nums">{c.average?.toFixed(1)}</b></span>{c.notes ? <span className="text-[13px] text-muted">{c.notes}</span> : null}</li>)}
                </ul>
              </>
            ) : <p className="text-[14px] text-muted">{ivs.length ? "No scorecards yet." : "No interviews yet."}</p>}
            {ivs.length ? <ul className="mt-4 flex flex-col gap-2 border-t border-line pt-4">{ivs.map((i) => <li key={String(i._id)} className="flex flex-wrap items-center justify-between gap-2 text-[13.5px]"><span>{i.kind} · {dshort(i.at)} {tshort(i.at)} · {i.place}</span><Link href={`/hiring/interviews/${i._id}`} className="btn bs sm">Scorecard</Link></li>)}</ul> : null}
          </Card>
          <Card title="Notes">
            {a.notes?.length ? <ul className="list">{a.notes.map((n, i) => <li key={i} className="flex-col items-start! gap-0.5"><span className="text-[14px]">{n.text}</span><span className="text-[12px] text-muted">{n.by} · {dshort(n.at)}{n.rating ? ` · ${n.rating}/5` : ""}</span></li>)}</ul> : <p className="text-[14px] text-muted">No notes yet.</p>}
            {canEdit ? <form action={addNote} className="mt-4 flex flex-col gap-2.5"><input type="hidden" name="id" value={String(a._id)} /><label><span className="sr-only">Add a note</span><textarea name="text" rows={2} className="inp" placeholder="Add a note for the hiring team" required /></label><Submit small variant="s" className="self-start">Add note</Submit></form> : null}
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Offer" id="offer" action={offer ? <Badge tone={offer.status === "accepted" ? "teal" : offer.status === "draft" ? "gold" : offer.status === "declined" ? "coral" : "navy"}>{offer.status === "draft" ? "Waiting for owner" : offer.status === "sent" ? "Sent" : offer.status === "accepted" ? "Accepted" : "Declined"}</Badge> : undefined}>
            {offer ? <KV cols={1} items={[["Monthly gross", naira(offer.salary)], ["Start date", dlong(offer.startDate)], ["Probation", `${offer.probationMonths ?? 3} months`], ["Answer by", dlong(offer.respondBy)]]} /> : <p className="text-[14px] text-muted">No offer yet.</p>}
            {hr && (a.stage === "interview" || a.stage === "offer") && (!offer || offer.status === "draft") ? (
              <form action={createOffer} className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
                <input type="hidden" name="applicationId" value={String(a._id)} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="field"><label htmlFor="salary">Monthly gross (₦)</label><input id="salary" name="salary" inputMode="numeric" required className="inp" defaultValue={offer?.salary ?? ""} /></div>
                  <div className="field"><label htmlFor="startDate">Start date</label><input id="startDate" name="startDate" type="date" className="inp" defaultValue={offer?.startDate ? new Date(offer.startDate).toISOString().slice(0, 10) : ""} /></div>
                  <div className="field"><label htmlFor="probationMonths">Probation (months)</label><input id="probationMonths" name="probationMonths" type="number" min={0} max={12} className="inp" defaultValue={offer?.probationMonths ?? 3} /></div>
                  <div className="field"><label htmlFor="respondBy">Answer by</label><input id="respondBy" name="respondBy" type="date" className="inp" defaultValue={offer?.respondBy ? new Date(offer.respondBy).toISOString().slice(0, 10) : ""} /></div>
                </div>
                <Submit className="self-start">{ctx.role === "owner" ? "Send offer" : "Send for owner sign-off"}</Submit>
              </form>
            ) : offer ? <LinkBtn small href={`/hiring/offers?sel=${offer._id}`} className="mt-4">Open offer letter</LinkBtn> : null}
          </Card>
          <Card title="CV and documents">
            {a.cvName ? <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-surface text-muted"><FileText size={18} aria-hidden /></span><span className="min-w-0"><b className="block truncate text-[14px]">{a.cvName}</b><span className="text-[12.5px] text-muted">Received {dshort(a.createdAt as Date)}</span></span></div> : <p className="text-[14px] text-muted">No CV attached.</p>}
            {a.coverNote ? <p className="mt-4 whitespace-pre-line border-t border-line pt-4 text-[14px] leading-relaxed">{a.coverNote}</p> : null}
          </Card>
        </div>
      </div>
    </>
  );
}
