import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Save, Send } from "lucide-react";
import { Employee, Goal, Review, ReviewCycle } from "@workforce/db";
import { Badge, Card, cn, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { firstName, idOrNull } from "@/lib/data";
import { getCtx } from "@/lib/session";
import { dlong } from "@/lib/time";
import { saveReview } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Performance review" };

const SCALE = ["Below", "Developing", "Meets", "Exceeds", "Outstanding"];

function Rate({ name, value, disabled, label }: { name: string; value?: number; disabled: boolean; label: string }) {
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-1.5">
      <legend className="sr-only">{label}</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {SCALE.map((s, i) => (
          <label key={s} className="cursor-pointer">
            <input type="radio" name={name} value={i + 1} defaultChecked={value === i + 1} className="peer sr-only" />
            <span className="flex h-full flex-col items-center justify-center rounded-lg border border-[#d5dae1] px-1 py-2 text-center text-[12px] leading-tight peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-teal peer-disabled:cursor-default"><b className="text-[14px]">{i + 1}</b><span className="hidden sm:block">{s}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** H2: fill in a review — goals first, then behaviours, then comments. */
export default async function ReviewFormPage({ params }: PageProps<"/performance/reviews/[id]">) {
  const ctx = await getCtx();
  const oid = idOrNull((await params).id);
  const r = oid ? await Review.findOne({ _id: oid, companyId: ctx.company._id }).lean() : null;
  if (!r) notFound();
  const emp = await Employee.findById(r.employeeId).select("name jobTitle managerId mentorId").lean();
  const mine = ctx.employee && String(ctx.employee._id) === String(r.employeeId);
  const isMgr = ctx.employee && (String(emp?.managerId) === String(ctx.employee._id) || String(emp?.mentorId) === String(ctx.employee._id));
  const hr = ctx.role === "owner" || ctx.role === "hr" || ctx.role === "auditor";
  if (!mine && !isMgr && !hr) notFound();
  if (mine && r.kind === "manager" && r.status !== "submitted") notFound();
  const [cycle, goals, selfR] = await Promise.all([
    r.cycleId ? ReviewCycle.findById(r.cycleId).lean() : null,
    Goal.find({ companyId: ctx.company._id, employeeId: r.employeeId }).sort({ due: 1 }).limit(6).lean(),
    r.kind === "manager" ? Review.findOne({ cycleId: r.cycleId, employeeId: r.employeeId, kind: "self" }).lean() : null,
  ]);
  const canEdit = r.status !== "submitted" && ctx.role !== "auditor" && ((r.kind === "self" && mine) || (r.kind === "manager" && (isMgr || ctx.role === "hr" || ctx.role === "owner")));
  const ratings = (r.ratings ?? {}) as unknown as Record<string, number>;
  const selfRatings = (selfR?.ratings ?? {}) as unknown as Record<string, number>;
  const criteria = ctx.company.reviewCriteria ?? [];
  const title = `${cycle?.name ?? "Review"} · ${r.kind === "self" ? "self-review" : emp?.name}`;
  return (
    <form action={saveReview} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={String(r._id)} />
      <PageHead
        title={title}
        sub={`${emp?.jobTitle ?? ""} · ${r.kind === "self" ? "Your own view" : `Reviewer ${r.reviewer ?? "—"}`}${cycle?.end ? ` · Due ${dlong(cycle.end)}` : ""}`}
        crumbs={[{ label: "Performance", href: mine ? "/me/reviews" : "/performance" }, { label: cycle?.name ?? "Review" }]}
        actions={canEdit ? <><Submit variant="s" name="intent" value="draft" icon={<Save size={16} aria-hidden />}>Save draft</Submit><Submit name="intent" value="submit" icon={<Send size={16} aria-hidden />} pending="Submitting…">Submit review</Submit></> : <Badge tone={r.status === "submitted" ? "teal" : "gray"}>{r.status === "submitted" ? `Submitted · ${r.overall?.toFixed(1) ?? ""}` : "Not started"}</Badge>}
      />
      {goals.map((g, i) => {
        const key = `Goal: ${g.title}`;
        return (
          <section key={String(g._id)} className="card flex flex-col gap-3">
            <input type="hidden" name="key" value={key} />
            <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-[16px]">Goal {i + 1} · {g.title}</h3><Badge tone="navy">{g.progress}% done</Badge></div>
            {selfRatings[key] ? <p className="text-[13px] text-muted">{firstName(emp?.name ?? "")}’s self-review · rated {selfRatings[key]}</p> : null}
            <div className="text-[13px] font-semibold">{r.kind === "self" ? "Your rating" : "Your rating"}</div>
            <Rate name={`r:${key}`} value={ratings[key]} disabled={!canEdit} label={`Rating for ${g.title}`} />
          </section>
        );
      })}
      <Card title="Behaviours">
        <ul className="flex flex-col gap-5">
          {criteria.map((c) => (
            <li key={c} className="grid gap-2 md:grid-cols-[200px_1fr] md:items-center">
              <input type="hidden" name="key" value={c} />
              <span><b className="block text-[14px]">{c}</b>{selfRatings[c] ? <span className="text-[12.5px] text-muted">Self: {selfRatings[c]}</span> : null}</span>
              <Rate name={`r:${c}`} value={ratings[c]} disabled={!canEdit} label={`Rating for ${c}`} />
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Comments">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="field"><label htmlFor="strengths">{r.kind === "self" ? "What went well" : "Strengths"}</label><textarea id="strengths" name="strengths" rows={4} className={cn("inp")} defaultValue={r.strengths ?? ""} disabled={!canEdit} /></div>
          <div className="field"><label htmlFor="improve">{r.kind === "self" ? "What I want to improve" : "To work on next"}</label><textarea id="improve" name="improve" rows={4} className="inp" defaultValue={r.improve ?? ""} disabled={!canEdit} /></div>
        </div>
      </Card>
    </form>
  );
}
