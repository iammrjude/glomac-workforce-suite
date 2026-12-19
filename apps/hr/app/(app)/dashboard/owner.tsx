// apps/hr/app/(app)/dashboard/owner.tsx
import Link from "next/link";
import { BookOpen, Briefcase, CalendarDays, Download, FileText, TrendingUp, Users, Wallet } from "lucide-react";
import { Application, Course, Employee, Job, Offer, PayrollRun } from "@workforce/db";
import { formatPeriod } from "@workforce/ui";
import { Badge, Bar, Card, IconTile, Kpi, KpiGrid, LinkBtn, PageHead } from "@/components/ui";
import { Columns } from "@/components/charts";
import { Submit } from "@/components/client";
import { monthEnds, monthShort, runCosts, seatUsage } from "@/lib/metrics";
import { naira, nairaShort } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { advancePayroll, approveJob, approveOffer } from "../approvals/actions";

/** Design A2: owner dashboard — cost, headcount, risk, and what is waiting for the owner. */
export async function OwnerDashboard({ ctx }: { ctx: Ctx }) {
  const cid = ctx.company._id;
  const now = new Date();
  const yearAgo = new Date(now.getTime() - 365 * 864e5);
  const [costs, all, courses, waitingRuns, offers, draftJobs, usage] = await Promise.all([
    runCosts(cid, 6),
    Employee.find({ companyId: cid }).select("startDate endDate status department staffType").lean(),
    Course.find({ companyId: cid }).select("mandatory enrolled date").lean(),
    PayrollRun.find({ companyId: cid, status: "finance_checked" }).lean(),
    Offer.find({ companyId: cid, status: "draft" }).lean(),
    Job.find({ companyId: cid, status: "draft" }).lean(),
    seatUsage(cid, ctx.company.planKey),
  ]);
  const active = all.filter((e) => e.status !== "exited");
  const last = costs.at(-1);
  const prevQ = costs.length >= 4 ? costs[costs.length - 4] : costs[0];
  const perHead = last && last.run.headcount ? last.cost / last.run.headcount : 0;
  const prevPerHead = prevQ && prevQ.run.headcount ? prevQ.cost / prevQ.run.headcount : 0;
  const change = prevPerHead ? ((perHead - prevPerHead) / prevPerHead) * 100 : 0;
  const left = all.filter((e) => e.status === "exited" && e.endDate && new Date(e.endDate) >= yearAgo).length;
  const turnover = active.length ? (left / active.length) * 100 : 0;
  const enrolments = courses.flatMap((c) => c.enrolled.map((e) => ({ ...e, mandatory: c.mandatory, date: c.date })));
  const completed = enrolments.filter((e) => e.status === "completed").length;
  const overdue = enrolments.filter((e) => e.mandatory && e.status !== "completed" && e.date && new Date(e.date) < now).length;
  const ends = monthEnds(6, now);
  const headcount = ends.map((d) => ({ label: monthShort(d), value: all.filter((e) => e.startDate && new Date(e.startDate) <= d && (!e.endDate || new Date(e.endDate) > d)).length }));

  const deptMap = new Map<string, { people: number; cost: number }>();
  if (last) {
    const byId = new Map(all.map((e) => [String(e._id), e.department || "Other"]));
    for (const s of last.slips) {
      const d = byId.get(String(s.employeeId)) ?? "Other";
      const cur = deptMap.get(d) ?? { people: 0, cost: 0 };
      cur.people++; cur.cost += (s.gross ?? 0) * 1.12;
      deptMap.set(d, cur);
    }
  }
  const depts = [...deptMap.entries()].sort((a, b) => b[1].people - a[1].people);
  const maxDept = Math.max(1, ...depts.map(([, v]) => v.cost));
  const offerApps = await Application.find({ _id: { $in: offers.map((o) => o.applicationId) } }).select("name jobId").lean();
  const offerJobs = await Job.find({ _id: { $in: offerApps.map((a) => a.jobId) } }).select("title").lean();
  const waiting = waitingRuns.length + offers.length + draftJobs.length;
  const pct = Math.min(100, Math.round((usage.seats / Math.max(1, usage.max)) * 100));

  return (
    <>
      <PageHead
        title="Company overview"
        sub={`Your people, cost and risk at a glance · ${now.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Lagos" })}`}
        actions={<><span className="btn bs pointer-events-none"><CalendarDays size={16} aria-hidden />Last 6 months</span><LinkBtn href="/reports?preset=board" variant="n" icon={Download}>Board report (PDF)</LinkBtn></>}
      />
      <KpiGrid>
        <Kpi icon={Wallet} label="Monthly payroll cost" value={nairaShort(last?.cost)} sub="Gross pay plus employer pension, NSITF and ITF" />
        <Kpi icon={Users} tone="navy" label="Cost per head" value={nairaShort(perHead)} sub={costs.length > 1 ? <><span className={change <= 0 ? "up" : "dn"}>{change > 0 ? "+" : "−"}{Math.abs(change).toFixed(1)}%</span> vs last quarter</> : "First quarter on Workforce Suite"} />
        <Kpi icon={TrendingUp} tone="gold" label="Staff turnover (12 mo)" value={`${turnover.toFixed(1)}%`} sub="Industry average about 9%" />
        <Kpi icon={BookOpen} tone="green" label="Training completion" value={enrolments.length ? `${Math.round((completed / enrolments.length) * 100)}%` : "—"} sub={overdue ? `${overdue} mandatory course${overdue === 1 ? "" : "s"} overdue` : "Nothing overdue"} href="/training" />
      </KpiGrid>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Monthly payroll cost" sub="Naira, millions">
          {costs.length ? <Columns label="Monthly payroll cost" data={costs.map((c) => ({ label: formatPeriod(c.run.period).slice(0, 3), value: Math.round(c.cost / 1e5) / 10 }))} format={(n) => n.toFixed(1)} />
            : <p className="text-muted">Your first payroll run will show here.</p>}
        </Card>
        <Card title="Headcount" sub="End of each month">
          <Columns label="Headcount" data={headcount} highlight="#3d5a80" />
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card title="Cost by department" pad={false} action={<Link href="/analytics" className="text-[13px] font-semibold no-underline">Details</Link>}>
          <div className="relative overflow-x-auto">
            <table className="t">
              <thead><tr><th>Department</th><th className="num">People</th><th className="num">Monthly cost</th><th className="hidden sm:table-cell">Share</th></tr></thead>
              <tbody>
                {depts.map(([d, v]) => (
                  <tr key={d}><td>{d}</td><td className="num">{v.people}</td><td className="num">{nairaShort(v.cost)}</td><td className="hidden w-[38%] sm:table-cell"><Bar value={(v.cost / maxDept) * 100} tone="navy" label={`${d} share`} /></td></tr>
                ))}
                {!depts.length ? <tr><td colSpan={4} className="text-muted">Run payroll to see costs by department.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="flex flex-col gap-5">
          <Card title="Waiting for your approval" action={waiting ? <Badge tone="gold">{waiting}</Badge> : null}>
            <ul className="list">
              {waitingRuns.map((r) => (
                <li key={String(r._id)} className="flex-wrap">
                  <IconTile icon={Wallet} tone="navy" />
                  <div className="min-w-0 flex-1"><b className="block font-semibold">{formatPeriod(r.period).split(" ")[0]} payroll · {nairaShort(r.net)} net</b><span className="text-[12.5px] text-muted">Finance approved</span></div>
                  <div className="flex gap-2"><LinkBtn href={`/payroll/${r.period}`} small>Review</LinkBtn><form action={advancePayroll}><input type="hidden" name="run" value={String(r._id)} /><input type="hidden" name="back" value="/dashboard" /><Submit small pending="…">Approve</Submit></form></div>
                </li>
              ))}
              {offers.map((o) => {
                const a = offerApps.find((x) => String(x._id) === String(o.applicationId));
                const j = offerJobs.find((x) => String(x._id) === String(a?.jobId));
                return (
                  <li key={String(o._id)} className="flex-wrap">
                    <IconTile icon={FileText} tone="navy" />
                    <div className="min-w-0 flex-1"><b className="block font-semibold">Offer letter · {a?.name ?? "Candidate"}</b><span className="text-[12.5px] text-muted">{j?.title ?? "Role"}, {naira(o.salary)} / month</span></div>
                    <div className="flex gap-2"><LinkBtn href="/hiring/offers" small>Review</LinkBtn><form action={approveOffer}><input type="hidden" name="id" value={String(o._id)} /><input type="hidden" name="back" value="/dashboard" /><Submit small pending="…">Approve</Submit></form></div>
                  </li>
                );
              })}
              {draftJobs.map((j) => (
                <li key={String(j._id)} className="flex-wrap">
                  <IconTile icon={Briefcase} tone="navy" />
                  <div className="min-w-0 flex-1"><b className="block font-semibold">New role · {j.title}</b><span className="text-[12.5px] text-muted">{j.salaryRange ? `Pay ${j.salaryRange}` : `${j.places} opening${j.places === 1 ? "" : "s"}`}</span></div>
                  <div className="flex gap-2"><LinkBtn href={`/hiring/jobs/${j._id}/edit`} small>Review</LinkBtn><form action={approveJob}><input type="hidden" name="id" value={String(j._id)} /><input type="hidden" name="back" value="/dashboard" /><Submit small pending="…">Approve</Submit></form></div>
                </li>
              ))}
              {!waiting ? <li className="text-muted">Nothing is waiting for you.</li> : null}
            </ul>
          </Card>
          {ctx.company.isGlomac ? null : (
            <Card title="Plan usage" action={<Link href="/settings/billing" className="text-[13px] font-semibold no-underline">Manage plan</Link>}>
              <div className="mb-2 flex justify-between text-sm"><span>{usage.plan?.name ?? "Free"} plan · {usage.seats} of {usage.max} seats</span><b>{pct}%</b></div>
              <Bar value={pct} tone="teal-dark" label="Seats used" />
              <p className="mt-3 text-[12.5px] text-muted">Interns, NYSC members, apprentices and casual workers count as half a seat.</p>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
