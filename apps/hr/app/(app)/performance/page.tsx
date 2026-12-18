// apps/hr/app/(app)/performance/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BellRing, Star } from "lucide-react";
import { Employee, Review, ReviewCycle } from "@workforce/db";
import { Badge, Bar, Card, cn, Empty, KV, PageHead, Table, Who } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/client";
import { sp, teamIds } from "@/lib/data";
import { getCtx, isStaffLike } from "@/lib/session";
import { dshort } from "@/lib/time";
import { closeCycle, createCycle, remindCycle } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Performance" };

const CST: Record<string, [string, string]> = { open: ["Active", "teal"], planned: ["Planned", "gray"], closed: ["Closed", "gray"] };

/** H1: review cycles and who has finished. Managers see their team’s reviews to do. */
export default async function PerformancePage({ searchParams }: PageProps<"/performance">) {
  const ctx = await getCtx();
  if (isStaffLike(ctx.role)) redirect("/me/reviews");
  const cid = ctx.company._id;
  const cycles = await ReviewCycle.find({ companyId: cid }).sort({ start: -1 }).lean();
  const selId = sp((await searchParams).cycle);
  const sel = cycles.find((c) => String(c._id) === selId) ?? cycles.find((c) => c.status === "open") ?? cycles[0];
  const team = await teamIds(ctx);
  const reviews = sel ? await Review.find({ cycleId: sel._id, ...(team ? { employeeId: { $in: team } } : {}) }).lean() : [];
  const people = new Map((await Employee.find({ _id: { $in: reviews.map((r) => r.employeeId) } }).select("name department jobTitle").lean()).map((p) => [String(p._id), p]));
  const ids = [...new Set(reviews.map((r) => String(r.employeeId)))];
  const self = (id: string) => reviews.find((r) => String(r.employeeId) === id && r.kind === "self");
  const mgr = (id: string) => reviews.find((r) => String(r.employeeId) === id && r.kind === "manager");
  const notStarted = ids.filter((id) => self(id)?.status !== "submitted" && self(id)?.status !== "draft").length;
  const selfDone = ids.filter((id) => self(id)?.status === "submitted").length;
  const mgrDone = ids.filter((id) => mgr(id)?.status === "submitted").length;
  const depts = [...new Set(ids.map((id) => people.get(id)?.department ?? "Other"))].sort();
  const admin = ctx.role === "owner" || ctx.role === "hr";
  return (
    <>
      <PageHead title={ctx.role === "manager" ? "Team reviews" : "Review cycles"} sub="Annual, mid-year, probation and programme reviews" crumbs={[{ label: "Performance" }]} />
      {!cycles.length ? <Empty icon={Star} title="No review cycles yet" text={admin ? "Start your first cycle below." : "HR hasn’t started a review cycle yet."} /> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cycles.slice(0, 8).map((c) => { const [st, tone] = CST[c.status] ?? ["—", "gray"]; return (
            <Link key={String(c._id)} href={`/performance?cycle=${c._id}`} scroll={false} className={cn("card block text-inherit no-underline hover:border-teal", sel && String(sel._id) === String(c._id) && "border-teal ring-1 ring-teal")}>
              <div className="flex items-start justify-between gap-2"><b className="text-[14.5px]">{c.name}</b><Badge tone={tone}>{st}</Badge></div>
              <p className="mt-1 text-[12.5px] text-muted">{dshort(c.start)} – {dshort(c.end)}</p>
            </Link>
          ); })}
        </div>
      )}
      {sel ? (
        <>
          <Card title={sel.name} action={admin && sel.status !== "closed" ? <div className="flex gap-2"><form action={remindCycle}><input type="hidden" name="id" value={String(sel._id)} /><Submit small variant="s" icon={<BellRing size={14} aria-hidden />}>Remind {notStarted} {notStarted === 1 ? "person" : "people"}</Submit></form><form action={closeCycle}><input type="hidden" name="id" value={String(sel._id)} /><ConfirmSubmit message={`Close ${sel.name}? No more reviews can be submitted.`} variant="s">Close cycle</ConfirmSubmit></form></div> : undefined}>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[["Not started", notStarted, "gray"], ["Self-review done", selfDone, "navy"], ["Manager review done", mgrDone, "teal"], ["People in cycle", ids.length, "gold"]].map(([k, v, t]) => <div key={String(k)} className="rounded-[10px] bg-surface p-3.5"><div className="text-[12.5px] text-muted">{k}</div><b className={cn("font-display text-[26px]", t === "teal" ? "text-teal" : "text-navy")}>{v}</b></div>)}
            </div>
            <div className="mt-4"><KV cols={3} items={[["Scale", "1–5 (Below → Outstanding)"], ["Closes", dshort(sel.end)], ["Criteria", (ctx.company.reviewCriteria ?? []).slice(0, 3).join(", ") + "…"]]} /></div>
          </Card>
          {admin ? (
            <Card title="By department" pad={false}>
              <Table cols={[{ label: "Department" }, { label: "In cycle", num: true }, { label: "Done", num: true }, { label: "Progress" }]} rows={depts.map((d) => { const inD = ids.filter((id) => (people.get(id)?.department ?? "Other") === d); const dn = inD.filter((id) => mgr(id)?.status === "submitted").length; const pct = inD.length ? Math.round((dn / inD.length) * 100) : 0; return { key: d, cells: [<b key="d">{d}</b>, inD.length, dn, <span key="p" className="flex items-center gap-3"><Bar value={pct} className="w-32" label={d} /><span className="text-[13px] tabular-nums">{pct}%</span></span>], phone: { title: d, sub: `${dn} of ${inD.length} done`, right: <b>{pct}%</b> } }; })} />
            </Card>
          ) : null}
          <Card title="People" pad={false}>
            <Table
              cols={[{ label: "Person" }, { label: "Self-review" }, { label: "Manager review" }, { label: "Score", num: true }, { label: "" }]}
              rows={ids.map((id) => {
                const p = people.get(id); const s = self(id), m = mgr(id);
                const b = (r?: (typeof reviews)[number]) => r?.status === "submitted" ? <Badge tone="teal">Done</Badge> : r?.status === "draft" ? <Badge tone="gold">In progress</Badge> : <Badge tone="gray">Not started</Badge>;
                return { key: id, href: m ? `/performance/reviews/${m._id}` : undefined, cells: [<Who key="w" name={p?.name ?? "Staff"} sub={p?.jobTitle} size={30} />, b(s), b(m), m?.overall?.toFixed(1) ?? "—", m ? <Link key="o" href={`/performance/reviews/${m._id}`} className="btn bs sm">{m.status === "submitted" ? "View" : "Review"}</Link> : null], phone: { title: p?.name ?? "Staff", sub: `Self: ${s?.status === "submitted" ? "done" : "not done"} · Manager: ${m?.status === "submitted" ? "done" : "not done"}`, right: m?.overall ? <b>{m.overall.toFixed(1)}</b> : undefined } };
              })}
              empty="No one in this cycle."
            />
          </Card>
        </>
      ) : null}
      {admin ? (
        <Card title="New cycle">
          <form action={createCycle} className="grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto] md:items-end">
            <div className="field"><label htmlFor="cname">Name</label><input id="cname" name="name" required className="inp" placeholder="e.g. H1 2027 review" /></div>
            <div className="field"><label htmlFor="cstart">Starts</label><input id="cstart" name="start" type="date" required className="inp" /></div>
            <div className="field"><label htmlFor="cend">Closes</label><input id="cend" name="end" type="date" required className="inp" /></div>
            <div className="field"><label htmlFor="cwho">Who</label><select id="cwho" name="who" className="inp"><option value="staff">Staff (not interns or casuals)</option><option value="all">Everyone</option><option value="interns">Interns, NYSC and apprentices</option><option value="probation">People on probation</option></select></div>
            <Submit>Start cycle</Submit>
          </form>
        </Card>
      ) : null}
    </>
  );
}
