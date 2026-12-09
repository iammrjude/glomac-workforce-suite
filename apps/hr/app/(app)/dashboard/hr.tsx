import Link from "next/link";
import { AlertTriangle, Briefcase, CalendarDays, ArrowRight, Cake, ChevronRight, Download, FileText, GraduationCap, Inbox, NotebookPen, Plus, User, Users, Wallet } from "lucide-react";
import { Application, Cohort, Employee, Job, LeaveRequest, Logbook, Offer, PayrollRun, STAFF_TYPES } from "@workforce/db";
import { formatDate, formatPeriod } from "@workforce/ui";
import { Badge, Card, IconTile, Kpi, KpiGrid, LinkBtn, PageHead } from "@/components/ui";
import { HBars, StepChecks } from "@/components/charts";
import { firstName, greeting, nairaShort, PAYROLL_STEP, staffLabel } from "@/lib/data";
import type { Ctx } from "@/lib/session";

const STEP_INDEX: Record<string, number> = { draft: 1, hr_checked: 2, finance_checked: 3, owner_approved: 4, paid: 5 };

/** Design A1: HR dashboard. */
export async function HrDashboard({ ctx }: { ctx: Ctx }) {
  const cid = ctx.company._id;
  const now = new Date();
  const today0 = new Date(now); today0.setHours(0, 0, 0, 0);
  const quarterAgo = new Date(now.getTime() - 90 * 864e5);
  const threeDaysAgo = new Date(now.getTime() - 3 * 864e5);

  const [people, joined, jobs, apps, out, pending, runs, offers, logbooks, cohorts] = await Promise.all([
    Employee.find({ companyId: cid, status: { $ne: "exited" } }).select("name staffType status startDate dateOfBirth").lean(),
    Employee.countDocuments({ companyId: cid, startDate: { $gte: quarterAgo } }),
    Job.find({ companyId: cid, status: "open", isInternship: { $ne: true } }).sort({ createdAt: 1 }).lean(),
    Application.find({ companyId: cid, isInternship: { $ne: true } }).select("jobId stage").lean(),
    LeaveRequest.find({ companyId: cid, status: "approved", start: { $lte: now }, end: { $gte: today0 } }).select("type").lean(),
    LeaveRequest.find({ companyId: cid, status: "pending" }).sort({ createdAt: 1 }).lean(),
    PayrollRun.find({ companyId: cid }).sort({ period: -1 }).limit(1).lean(),
    Offer.find({ companyId: cid, status: "draft" }).lean(),
    Logbook.countDocuments({ companyId: cid, submittedAt: { $ne: null }, mentorSignedAt: null }),
    Cohort.find({ companyId: cid, status: { $in: ["active", "finishing"] } }).lean(),
  ]);
  const run = runs[0];
  const waiting = pending.length + (run && run.status === "draft" ? 1 : 0);
  const older = pending.filter((p) => new Date(p.createdAt as unknown as string) < threeDaysAgo).length;
  const byType = STAFF_TYPES.map((t) => ({ key: t, label: staffLabel(t), value: people.filter((p) => p.staffType === t).length })).filter((x) => x.value).sort((a, b) => b.value - a.value);
  const outTypes = Object.entries(out.reduce<Record<string, number>>((m, l) => ({ ...m, [l.type]: (m[l.type] ?? 0) + 1 }), {}));
  const stages = ["applied", "screening", "interview", "offer", "hired"].map((s) => ({ s, n: apps.filter((a) => a.stage === s).length }));
  const peopleById = new Map(people.map((p) => [String(p._id), p.name]));

  const attention: Array<{ icon: typeof Wallet; tone: string; title: string; sub: string; who: string; whoTone: string; href: string }> = [];
  if (run && run.status !== "paid") {
    const [label, tone] = PAYROLL_STEP[run.status] ?? ["", "gray"];
    attention.push({ icon: Wallet, tone: "gold", title: `${formatPeriod(run.period).split(" ")[0]} payroll`, sub: `${label} · ${nairaShort(run.net)}`, who: run.status === "draft" ? "You" : run.status === "hr_checked" ? "Finance" : run.status === "finance_checked" ? "Owner" : "Pay", whoTone: tone, href: `/payroll/${run.period}` });
  }
  for (const l of pending.slice(0, 2)) {
    attention.push({ icon: CalendarDays, tone: "teal", title: `Leave: ${peopleById.get(String(l.employeeId)) ?? "Staff member"}`, sub: `${l.type[0]!.toUpperCase()}${l.type.slice(1)} leave · ${formatDate(l.start)} · ${l.days} day${l.days === 1 ? "" : "s"}`, who: "You", whoTone: "teal", href: "/leave" });
  }
  if (offers.length) attention.push({ icon: FileText, tone: "navy", title: `${offers.length} offer letter${offers.length === 1 ? "" : "s"} to send`, sub: "Drafts waiting for sign-off", who: "Owner", whoTone: "navy", href: "/hiring/offers" });
  if (logbooks) attention.push({ icon: NotebookPen, tone: "green", title: `${logbooks} intern logbook${logbooks === 1 ? "" : "s"}`, sub: "Awaiting mentor sign-off", who: "Mentors", whoTone: "green", href: "/interns" });

  const soon = new Date(now.getTime() + 45 * 864e5);
  const upcoming: Array<{ icon: typeof Cake; title: string; when: string; at: number }> = [];
  for (const p of people) {
    if (p.dateOfBirth) {
      const b = new Date(p.dateOfBirth); const next = new Date(now.getFullYear(), b.getMonth(), b.getDate());
      if (next < today0) next.setFullYear(now.getFullYear() + 1);
      if (next <= soon) upcoming.push({ icon: Cake, title: `${p.name} — birthday`, when: next.getTime() - today0.getTime() < 2 * 864e5 && next.getDate() !== now.getDate() ? "Tomorrow" : formatDate(next).replace(/ \d{4}$/, ""), at: next.getTime() });
    }
    if (p.status === "probation" && p.startDate) {
      const end = new Date(p.startDate); end.setMonth(end.getMonth() + 3);
      if (end >= today0 && end <= soon) upcoming.push({ icon: User, title: `${p.name} — probation ends`, when: formatDate(end).replace(/ \d{4}$/, ""), at: end.getTime() });
    }
  }
  for (const c of cohorts) if (c.end && new Date(c.end) <= soon && new Date(c.end) >= today0) upcoming.push({ icon: GraduationCap, title: `${c.name} ends`, when: formatDate(c.end).replace(/ \d{4}$/, ""), at: new Date(c.end).getTime() });
  upcoming.sort((a, b) => a.at - b.at);

  const dateLine = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
  const short = ctx.company.name.split(" ")[0];

  return (
    <>
      <PageHead
        title={`${greeting()}, ${firstName(ctx.employee?.name ?? ctx.user.name)}`}
        sub={`${dateLine} · Here is what is happening at ${short} today.`}
        actions={<><LinkBtn href="/api/export/people" icon={Download} prefetch={false}>Export</LinkBtn><LinkBtn href="/people/new" variant="p" icon={Plus}>Add employee</LinkBtn></>}
      />
      <KpiGrid>
        <Kpi icon={Users} label="Headcount" value={people.length} sub={<><span className="up">+{joined}</span> this quarter</>} href="/people" />
        <Kpi icon={Briefcase} tone="navy" label="Open roles" value={jobs.length} sub={`${apps.filter((a) => !["hired", "rejected"].includes(a.stage)).length} active applicants`} href="/hiring/jobs" />
        <Kpi icon={CalendarDays} tone="gold" label="Out today" value={out.length} sub={outTypes.length ? outTypes.map(([t, n]) => `${n} ${t}`).join(" · ") : "Everyone is in"} href="/leave/calendar" />
        <Kpi icon={Inbox} tone="coral" label="Waiting on you" value={waiting} sub={older ? <><span className="dn">{older}</span> older than 3 days</> : "All recent"} href="/approvals" />
      </KpiGrid>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Card title="People by staff type" sub={`${people.length} people across ${byType.length} staff types`} action={<Link href="/people" className="text-[13px] font-semibold no-underline">See everyone</Link>}>
          <HBars items={byType} />
        </Card>
        <Card title="Needs attention" action={<Link href="/approvals" className="text-[13px] font-semibold no-underline">Open approvals</Link>}>
          {attention.length ? (
            <ul className="list">
              {attention.map((a) => (
                <li key={a.title}>
                  <IconTile icon={a.icon} tone={a.tone} />
                  <Link href={a.href} className="min-w-0 flex-1 text-inherit no-underline">
                    <b className="block truncate font-semibold text-ink">{a.title}</b>
                    <span className="block truncate text-[12.5px] text-muted">{a.sub}</span>
                  </Link>
                  <Badge tone={a.whoTone}>{a.who}</Badge>
                </li>
              ))}
            </ul>
          ) : <p className="text-muted">Nothing needs you right now.</p>}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,.9fr)]">
        <Card title="Hiring" action={<Link href="/hiring/pipeline" className="text-[13px] font-semibold no-underline">View pipeline</Link>}>
          <div className="grid grid-cols-3 gap-2.5">
            {stages.map(({ s, n }, i) => (
              <Link key={s} href={`/hiring/pipeline`} className={`rounded-xl px-3.5 py-3 no-underline ${i > 2 ? "col-span-1 sm:col-span-1" : ""} ${["bg-surface text-ink", "bg-navy-50 text-navy-700", "bg-teal-50 text-teal-600", "bg-gold-50 text-gold-800", "bg-green-50 text-green-700"][i]}`}>
                <span className="block text-[13px] font-semibold">{s[0]!.toUpperCase() + s.slice(1)}</span>
                <b className="mt-1 block font-display text-2xl font-extrabold text-navy">{n}</b>
              </Link>
            ))}
          </div>
          <ul className="list mt-4">
            {jobs.slice(0, 4).map((j) => {
              const mine = apps.filter((a) => String(a.jobId) === String(j._id));
              const furthest = mine.some((a) => a.stage === "offer") ? `${mine.filter((a) => a.stage === "offer").length} in offer` : mine.some((a) => a.stage === "interview") ? `${mine.filter((a) => a.stage === "interview").length} interviewing` : mine.length ? "Screening" : "Just opened";
              return (
                <li key={String(j._id)}>
                  <Link href={`/hiring/pipeline?job=${j._id}`} className="flex min-w-0 flex-1 items-center gap-2 text-inherit no-underline">
                    <span className="min-w-0 flex-1"><b className="block truncate font-semibold">{j.title}</b><span className="text-[12.5px] text-muted">{mine.length} applicant{mine.length === 1 ? "" : "s"} · {furthest}</span></span>
                    <ChevronRight size={16} className="text-muted" aria-hidden />
                  </Link>
                </li>
              );
            })}
            {!jobs.length ? <li className="text-muted">No open roles. <Link href="/hiring/jobs/new">Post a job</Link></li> : null}
          </ul>
        </Card>

        <Card>
          {run ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div><h2>{formatPeriod(run.period)} payroll</h2><p className="mt-0.5 text-[13px] text-muted">{run.headcount} people · pay date {formatDate(run.payDate).replace(/ \d{4}$/, "")}</p></div>
                <Badge tone={PAYROLL_STEP[run.status]?.[1]}>{PAYROLL_STEP[run.status]?.[0]}</Badge>
              </div>
              <dl className="mt-5 grid grid-cols-3 gap-3">
                {[["Gross pay", run.gross], ["Deductions", run.deductions], ["Net to bank", run.net]].map(([k, v]) => (
                  <div key={k as string}><dt className="text-[12.5px] text-muted">{k}</dt><dd className="m-0 font-display text-xl font-extrabold text-navy xl:text-[22px]">{nairaShort(v as number)}</dd></div>
                ))}
              </dl>
              <div className="mt-5"><StepChecks steps={["Prepared", "HR approved", "Finance", "Owner", "Paid"]} done={STEP_INDEX[run.status] ?? 0} /></div>
              <LinkBtn href={`/payroll/${run.period}`} className="mt-5 w-full">Open payroll run <ArrowRight size={16} aria-hidden /></LinkBtn>
            </>
          ) : (
            <div className="flex flex-col items-start gap-3"><h2>Payroll</h2><p className="text-muted">No payroll run yet this month.</p><LinkBtn href="/payroll/new" variant="p">Start a payroll run</LinkBtn></div>
          )}
        </Card>

        <Card title="Coming up" className="lg:col-span-2 xl:col-span-1">
          {upcoming.length ? (
            <ul className="list">
              {upcoming.slice(0, 5).map((u) => (
                <li key={u.title}><span className="grid size-[34px] shrink-0 place-items-center rounded-[9px] bg-surface text-muted"><u.icon size={16} aria-hidden /></span><span className="min-w-0 flex-1 text-[14.5px]">{u.title}</span><span className="text-[12.5px] text-muted">{u.when}</span></li>
              ))}
            </ul>
          ) : <p className="flex items-center gap-2 text-muted"><AlertTriangle size={15} aria-hidden />Nothing in the next few weeks.</p>}
        </Card>
      </div>
    </>
  );
}
