import type { Metadata } from "next";
import Link from "next/link";
import { Star } from "lucide-react";
import { Goal, Review, ReviewCycle } from "@workforce/db";
import { Badge, Bar, Card, LinkBtn, PageHead, Table } from "@/components/ui";
import { requireEmployee } from "@/lib/session";
import { dlong, dshort } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "My reviews" };

const label = (n: number) => (n >= 4.5 ? "Outstanding" : n >= 4 ? "Exceeds expectations" : n >= 3 ? "Meets expectations" : n >= 2 ? "Partly meets" : "Below expectations");

/** B5: my reviews and goals. */
export default async function MyReviewsPage() {
  const ctx = await requireEmployee();
  const e = ctx.employee;
  const cid = ctx.company._id;
  const [cycle, reviews, goals] = await Promise.all([
    ReviewCycle.findOne({ companyId: cid, status: "open" }).sort({ end: 1 }).lean(),
    Review.find({ companyId: cid, employeeId: e._id }).sort({ createdAt: -1 }).lean(),
    Goal.find({ companyId: cid, employeeId: e._id }).sort({ due: 1 }).lean(),
  ]);
  const cycles = new Map((await ReviewCycle.find({ _id: { $in: reviews.map((r) => r.cycleId) } }).lean()).map((c) => [String(c._id), c]));
  const self = cycle ? reviews.find((r) => String(r.cycleId) === String(cycle._id) && r.kind === "self") : undefined;
  const last = reviews.find((r) => r.kind === "manager" && r.status === "submitted" && r.overall);
  const done = goals.filter((g) => g.status === "done").length;
  const selfDone = self?.status === "submitted";
  return (
    <>
      <PageHead title="My reviews" sub="Your reviews and goals" actions={cycle && !selfDone ? <LinkBtn variant="p" href={self ? `/performance/reviews/${self._id}` : "/performance"} icon={Star}>Continue self-review</LinkBtn> : undefined} />
      {cycle && !selfDone ? (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-gold/60 bg-gold-50">
          <div><b className="text-[15px] text-ink">Your {cycle.name} self-review is due on {dlong(cycle.end)}</b><p className="mt-0.5 text-[13px] text-muted">{done} of {goals.length} goals done · about 10 minutes</p></div>
          <LinkBtn variant="n" href={self ? `/performance/reviews/${self._id}` : "/performance"}>Continue</LinkBtn>
        </div>
      ) : null}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card title={`My goals${cycle ? ` for ${cycle.name}` : ""}`} action={<Link href="/goals">All goals</Link>}>
          {goals.length ? (
            <ul className="flex flex-col gap-4">
              {goals.map((g) => (
                <li key={String(g._id)}>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[14px]"><b className="font-semibold">{g.title}</b><span className="flex items-center gap-2"><b className="tabular-nums">{g.progress}%</b><Badge tone={g.status === "done" ? "teal" : g.status === "at_risk" ? "coral" : "navy"}>{g.status === "done" ? "Done" : g.status === "at_risk" ? "At risk" : "On track"}</Badge></span></div>
                  <Bar value={g.progress} label={g.title} tone={g.status === "at_risk" ? "coral" : undefined} />
                  {g.due ? <div className="mt-1 text-[12px] text-muted">Due {dshort(g.due)}</div> : null}
                </li>
              ))}
            </ul>
          ) : <p className="text-[14px] text-muted">Your manager will set goals with you at the start of the review cycle.</p>}
        </Card>
        <Card title="Last score">
          {last ? (
            <>
              <div className="flex items-baseline gap-2"><span className="font-display text-[44px] font-extrabold text-navy">{last.overall?.toFixed(1)}</span><span className="text-[14px] font-semibold text-teal">{label(last.overall ?? 0)}</span></div>
              <p className="text-[13px] text-muted">{cycles.get(String(last.cycleId))?.name ?? ""} · {last.reviewer}</p>
              {last.strengths ? <p className="mt-3 text-[14px] italic">“{last.strengths}”</p> : null}
            </>
          ) : <p className="text-[14px] text-muted">No finished reviews yet.</p>}
        </Card>
      </div>
      <Card title="All my reviews" pad={false}>
        <Table
          cols={[{ label: "Review" }, { label: "Reviewer" }, { label: "Score", num: true }, { label: "Status" }]}
          rows={reviews.map((r) => {
            const st = r.status === "submitted" ? ["Shared", "teal"] : r.status === "draft" ? ["In progress", "gold"] : ["Not started", "gray"];
            return {
              key: String(r._id), href: `/performance/reviews/${r._id}`,
              cells: [<b key="c" className="font-semibold">{cycles.get(String(r.cycleId))?.name ?? "Review"} · {r.kind === "self" ? "self-review" : "manager review"}</b>, r.kind === "self" ? "You" : r.reviewer ?? "—", r.overall ? r.overall.toFixed(1) : "—", <Badge key="s" tone={st[1]}>{st[0]}</Badge>],
              phone: { title: `${cycles.get(String(r.cycleId))?.name ?? "Review"} · ${r.kind === "self" ? "self" : "manager"}`, sub: r.kind === "self" ? "You" : r.reviewer ?? "", right: <Badge tone={st[1]}>{st[0]}</Badge> },
            };
          })}
          empty="Your reviews will show here."
        />
      </Card>
    </>
  );
}
