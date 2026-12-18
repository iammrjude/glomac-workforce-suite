// apps/hr/app/(app)/approvals/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Briefcase, CalendarDays, Check, Clock, FileText, Inbox, TriangleAlert, Wallet } from "lucide-react";
import { Application, canSendBackPayroll, Employee, Job, LeaveRequest, Offer, payrollStatusesFor, payrollStepRule, PayrollRun, Timesheet, WAITING_STEPS } from "@workforce/db";
import { canSeePayroll, payrollActor } from "@/lib/payroll-actor";
import { Badge, Card, cn, Empty, LinkBtn, PageHead, Tabs, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { StepLine } from "@/components/charts";
import { getCtx, isStaffLike } from "@/lib/session";
import { naira, nairaShort, nowMs, sp, teamIds } from "@/lib/data";
import { ago, cap, dshort, period, range } from "@/lib/time";
import { advancePayroll, approveJob, approveOffer, decideLeave, decideTimesheet, sendBackPayroll } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Approvals" };

type Item = { key: string; kind: "payroll" | "leave" | "offer" | "timesheet" | "job"; label: string; tone: string; title: string; sub: string; at: Date; id: string };
const ICON = { payroll: Wallet, leave: CalendarDays, offer: FileText, timesheet: Clock, job: Briefcase };

/** Design I8: everything waiting for the signed-in person, with the chosen item open beside the list. */
export default async function ApprovalsPage({ searchParams }: PageProps<"/approvals">) {
  const ctx = await getCtx();
  const q = await searchParams;
  const tab = sp(q.tab) || "waiting";
  const cid = ctx.company._id;
  const isHr = ctx.role === "owner" || ctx.role === "hr" || ctx.role === "auditor";
  const team = await teamIds(ctx);
  const inTeam = team ? { employeeId: { $in: team.filter((t) => String(t) !== String(ctx.employee?._id)) } } : {};
  const since = new Date(nowMs() - 45 * 864e5);
  const items: Item[] = [];
  /* Payroll waiting for this person: see packages/db/src/payroll-rules.ts */
  const seesPayroll = canSeePayroll(ctx);
  const payrollWaiting = seesPayroll ? (ctx.role === "auditor" ? [...WAITING_STEPS] : payrollStatusesFor(await payrollActor(ctx))) : [];

  if (tab === "waiting" || tab === "done") {
    const waiting = tab === "waiting";
    const [leaves, sheets, runs, offers, jobs] = await Promise.all([
      isStaffLike(ctx.role) ? [] : LeaveRequest.find({ companyId: cid, ...inTeam, ...(waiting ? { status: "pending" } : { status: { $in: ["approved", "rejected"] }, decidedAt: { $gte: since } }) }).sort({ createdAt: -1 }).limit(40).lean(),
      isStaffLike(ctx.role) ? [] : Timesheet.find({ companyId: cid, ...inTeam, ...(waiting ? { status: "submitted" } : { status: { $in: ["approved", "rejected"] }, updatedAt: { $gte: since } }) }).sort({ updatedAt: -1 }).limit(40).lean(),
      seesPayroll ? PayrollRun.find({ companyId: cid, ...(waiting ? { status: { $in: payrollWaiting }, headcount: { $gt: 0 } } : { status: "paid", updatedAt: { $gte: since } }) }).sort({ period: -1 }).lean() : [],
      isHr ? Offer.find({ companyId: cid, ...(waiting ? { status: "draft" } : { status: { $in: ["sent", "accepted", "declined"] }, updatedAt: { $gte: since } }) }).sort({ updatedAt: -1 }).lean() : [],
      isHr ? Job.find({ companyId: cid, ...(waiting ? { status: "draft" } : { status: "open", updatedAt: { $gte: since } }) }).sort({ updatedAt: -1 }).lean() : [],
    ]);
    const people = await Employee.find({ companyId: cid, _id: { $in: [...leaves, ...sheets].map((x) => x.employeeId) } }).select("name").lean();
    const name = new Map(people.map((p) => [String(p._id), p.name]));
    const apps = await Application.find({ _id: { $in: offers.map((o) => o.applicationId) } }).select("name jobId").lean();
    const appBy = new Map(apps.map((a) => [String(a._id), a]));
    const jobTitles = new Map((await Job.find({ _id: { $in: apps.map((a) => a.jobId) } }).select("title").lean()).map((j) => [String(j._id), j.title]));
    for (const r of runs) items.push({ key: `payroll-${r._id}`, kind: "payroll", label: "Payroll", tone: "gold", id: String(r._id), title: `${period(r.period)} payroll`, sub: `${nairaShort(r.net)} net to ${r.headcount} people`, at: (r.updatedAt as Date) ?? new Date() });
    for (const l of leaves) items.push({ key: `leave-${l._id}`, kind: "leave", label: "Leave", tone: "navy", id: String(l._id), title: `${name.get(String(l.employeeId)) ?? "Staff"} · ${l.type} leave ${range(l.start, l.end)}`, sub: `${l.days} working day${l.days === 1 ? "" : "s"}${l.reason ? ` · ${l.reason}` : ""}`, at: l.createdAt as Date });
    for (const o of offers) {
      const a = appBy.get(String(o.applicationId));
      items.push({ key: `offer-${o._id}`, kind: "offer", label: "Offer", tone: "plum", id: String(o._id), title: `${a?.name ?? "Candidate"} · ${jobTitles.get(String(a?.jobId)) ?? "Offer"}`, sub: `${naira(o.salary)} a month${o.startDate ? ` · starts ${dshort(o.startDate)}` : ""}`, at: o.updatedAt as Date });
    }
    for (const t of sheets) items.push({ key: `timesheet-${t._id}`, kind: "timesheet", label: "Timesheet", tone: "sky", id: String(t._id), title: `${name.get(String(t.employeeId)) ?? "Staff"} · ${t.totalHours} hours`, sub: `Week of ${dshort(t.weekStart)}`, at: t.updatedAt as Date });
    for (const j of jobs) items.push({ key: `job-${j._id}`, kind: "job", label: "New role", tone: "teal", id: String(j._id), title: j.title, sub: `${j.department || "No department"} · ${j.places} place${j.places === 1 ? "" : "s"}`, at: j.updatedAt as Date });
  } else if (ctx.employee) {
    const mine = await LeaveRequest.find({ companyId: cid, employeeId: ctx.employee._id }).sort({ createdAt: -1 }).limit(30).lean();
    for (const l of mine) items.push({ key: `leave-${l._id}`, kind: "leave", label: cap(l.status === "rejected" ? "declined" : l.status), tone: l.status === "approved" ? "teal" : l.status === "pending" ? "gold" : "gray", id: String(l._id), title: `${cap(l.type)} leave · ${range(l.start, l.end)}`, sub: `${l.days} day${l.days === 1 ? "" : "s"}${l.decidedBy ? ` · ${l.decidedBy}` : ""}`, at: l.createdAt as Date });
  }
  items.sort((a, b) => b.at.getTime() - a.at.getTime());

  const selKey = sp(q.sel);
  const sel = items.find((i) => i.key === selKey) ?? (selKey ? undefined : items[0]);
  const waitingCount = tab === "waiting" ? items.length : undefined;
  const href = (k: string) => `/approvals?tab=${tab}&sel=${k}`;
  const back = `/approvals?tab=${tab}`;

  return (
    <>
      <PageHead title="Approvals" sub="Everything waiting for you, in one place" />
      <Tabs items={[
        { label: "Waiting for me", href: "/approvals", on: tab === "waiting", count: waitingCount },
        { label: "I asked for", href: "/approvals?tab=mine", on: tab === "mine" },
        { label: "Done", href: "/approvals?tab=done", on: tab === "done" },
      ]} />
      {!items.length ? (
        <Empty icon={Inbox} title={tab === "waiting" ? "You’re all caught up" : "Nothing here yet"} text={tab === "waiting" ? "New requests will appear here as soon as someone sends one." : "Requests show here once there are some."} />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <Card pad={false} className={cn(selKey && "max-lg:hidden")}>
            <ul className="flex flex-col gap-1 p-2">
              {items.map((i) => {
                const I = ICON[i.kind];
                const on = sel?.key === i.key;
                return (
                  <li key={i.key}>
                    <Link href={href(i.key)} scroll={false} aria-current={on ? "true" : undefined} className={cn("flex gap-3 rounded-[10px] p-3 text-inherit no-underline", on ? "bg-teal-50 ring-1 ring-teal/30" : "hover:bg-surface")}>
                      <span className="mt-0.5 grid size-8 flex-none place-items-center rounded-lg border border-line bg-white text-muted"><I size={15} aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2"><Badge tone={i.tone}>{i.label}</Badge><span className="text-[12px] text-muted">{ago(i.at)}</span></span>
                        <b className="mt-1.5 block truncate text-[14px] text-ink">{i.title}</b>
                        <span className="block truncate text-[12.5px] text-muted">{i.sub}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
          {sel ? (
            <div className={cn(!selKey && "max-lg:hidden")}>
              <Link href={back} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold no-underline lg:hidden"><ArrowLeft size={15} aria-hidden />All requests</Link>
              <Detail item={sel} back={href(sel.key)} readOnly={ctx.role === "auditor" || tab !== "waiting"} role={ctx.role} />
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}

async function Detail({ item, back, readOnly, role }: { item: Item; back: string; readOnly: boolean; role: string }) {
  const hidden = <><input type="hidden" name="back" value={back.replace(/&sel=.*/, "")} /></>;
  if (item.kind === "payroll") {
    const run = await PayrollRun.findById(item.id).lean();
    if (!run) return null;
    const steps = ["Prepared", "HR checked", "Finance checked", "Owner sign-off", "Paid"];
    const idx = ["draft", "hr_checked", "finance_checked", "owner_approved", "paid"].indexOf(run.status);
    const prev = await PayrollRun.findOne({ companyId: run.companyId, period: { $lt: run.period } }).sort({ period: -1 }).lean();
    const diff = prev ? run.net - prev.net : 0;
    const ctx = await getCtx();
    const actor = await payrollActor(ctx, run.preparedById);
    const rule = payrollStepRule(run.status, actor);
    const nextLabel = rule.label;
    return (
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><Badge tone="gold">Payroll</Badge><h2 className="mt-2 text-[22px]">{period(run.period)} payroll</h2><p className="mt-1 text-[13px] text-muted">Pay date {dshort(run.payDate)} · {run.headcount} people</p></div>
          <LinkBtn small href={`/payroll/${run.period}`} icon={ArrowRight}>Open full run</LinkBtn>
        </div>
        <div className="my-5"><StepLine steps={steps} current={idx} /></div>
        <dl className="overflow-hidden rounded-[10px] border border-line">
          {[["Gross pay", run.gross], ["PAYE tax", run.paye], ["Employee pension", run.pension], ["NHF, WHT and other", Math.max(0, run.deductions - run.paye - run.pension)], ["Net to bank", run.net]].map(([k, v]) => (
            <div key={String(k)} className="flex justify-between gap-3 border-t border-line px-4 py-3 text-[14px] first:border-t-0"><dt>{k}</dt><dd className="m-0 font-semibold tabular-nums">{naira(Number(v))}</dd></div>
          ))}
        </dl>
        {prev && diff !== 0 ? <div className="note mt-4"><TriangleAlert size={16} aria-hidden className="mt-0.5 flex-none" />Net pay is {naira(Math.abs(diff))} {diff > 0 ? "higher" : "lower"} than {period(prev.period).split(" ")[0]}.</div> : null}
        {!readOnly && role !== "auditor" && run.status === "owner_approved" ? <p className="mt-4 text-[13.5px]"><Link href={`/payroll/${run.period}`} className="font-semibold">Open the payroll</Link> to enter the bank reference and mark it paid.</p> : null}
        {!readOnly && role !== "auditor" && run.status !== "owner_approved" && (rule.can || canSendBackPayroll(run.status, actor)) ? (
          <form className="mt-4 flex flex-col gap-3">
            {rule.reason ? <p className="text-[13px] text-coral">{rule.reason}</p> : null}
            <input type="hidden" name="run" value={String(run._id)} />{hidden}
            <div className="field"><label htmlFor="pc">Comment</label><textarea id="pc" name="comment" rows={3} className="inp" placeholder="Optional — visible to everyone in the chain" /></div>
            <div className="flex flex-wrap justify-end gap-2.5">
              {canSendBackPayroll(run.status, actor) ? <Submit variant="d" formAction={sendBackPayroll}>Send back</Submit> : null}
              {rule.can ? <Submit icon={<Check size={16} aria-hidden />} formAction={advancePayroll}>{nextLabel}</Submit> : null}
            </div>
          </form>
        ) : null}
      </Card>
    );
  }
  if (item.kind === "leave") {
    const l = await LeaveRequest.findById(item.id).lean();
    if (!l) return null;
    const p = await Employee.findById(l.employeeId).select("name jobTitle department leaveTaken companyId").lean();
    const taken = Number((p?.leaveTaken as unknown as Record<string, number> | undefined)?.[l.type] ?? 0);
    const others = await LeaveRequest.countDocuments({ companyId: l.companyId, status: "approved", employeeId: { $ne: l.employeeId }, start: { $lte: l.end }, end: { $gte: l.start } });
    return (
      <Card>
        <Badge tone="navy">Leave</Badge>
        <div className="mt-3"><Who name={p?.name ?? "Staff"} sub={`${p?.jobTitle ?? ""}${p?.department ? ` · ${p.department}` : ""}`} size={42} /></div>
        <dl className="kv mt-5">
          <div><dt>Type</dt><dd>{cap(l.type)} leave</dd></div>
          <div><dt>Dates</dt><dd>{range(l.start, l.end)} · {l.days} working day{l.days === 1 ? "" : "s"}</dd></div>
          <div><dt>Already taken this year</dt><dd>{taken} day{taken === 1 ? "" : "s"}</dd></div>
          <div><dt>Others away then</dt><dd>{others ? `${others} ${others === 1 ? "person" : "people"}` : "Nobody"}</dd></div>
          {l.reason ? <div className="col-span-full"><dt>Reason</dt><dd className="font-normal">{l.reason}</dd></div> : null}
          {l.decidedBy ? <div className="col-span-full"><dt>Decided by</dt><dd>{l.decidedBy}{l.comment ? ` — “${l.comment}”` : ""}</dd></div> : null}
        </dl>
        {!readOnly && l.status === "pending" ? (
          <form action={decideLeave} className="mt-5 flex flex-col gap-3">
            <input type="hidden" name="id" value={String(l._id)} />{hidden}
            <div className="field"><label htmlFor="lc">Comment</label><textarea id="lc" name="comment" rows={2} className="inp" placeholder="Optional — they will see this" /></div>
            <div className="flex flex-wrap justify-end gap-2.5"><Submit variant="d" name="decision" value="decline">Decline</Submit><Submit icon={<Check size={16} aria-hidden />} name="decision" value="approve">Approve</Submit></div>
          </form>
        ) : null}
      </Card>
    );
  }
  if (item.kind === "offer") {
    const o = await Offer.findById(item.id).lean();
    if (!o) return null;
    const a = await Application.findById(o.applicationId).lean();
    const j = a?.jobId ? await Job.findById(a.jobId).select("title department location").lean() : null;
    return (
      <Card>
        <Badge tone="plum">Offer</Badge>
        <h2 className="mt-2 text-[22px]">{a?.name}</h2>
        <p className="mt-1 text-[13px] text-muted">{j?.title}{j?.department ? ` · ${j.department}` : ""}</p>
        <dl className="kv mt-5">
          <div><dt>Salary</dt><dd>{naira(o.salary)} a month</dd></div>
          <div><dt>Start date</dt><dd>{dshort(o.startDate)}</dd></div>
          <div><dt>Location</dt><dd>{j?.location || "—"}</dd></div>
          <div><dt>Status</dt><dd>{cap(o.status)}</dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          {a ? <LinkBtn href={`/hiring/candidates/${a._id}`}>Open candidate</LinkBtn> : null}
          {!readOnly && o.status === "draft" ? <form action={approveOffer}><input type="hidden" name="id" value={String(o._id)} />{hidden}<Submit icon={<Check size={16} aria-hidden />}>Approve and send offer</Submit></form> : null}
        </div>
      </Card>
    );
  }
  if (item.kind === "timesheet") {
    const t = await Timesheet.findById(item.id).lean();
    if (!t) return null;
    const p = await Employee.findById(t.employeeId).select("name jobTitle").lean();
    return (
      <Card>
        <Badge tone="sky">Timesheet</Badge>
        <div className="mt-3"><Who name={p?.name ?? "Staff"} sub={`Week of ${dshort(t.weekStart)} · ${t.totalHours} hours`} size={42} /></div>
        <ul className="list mt-5">
          {t.entries.map((e, i) => <li key={i} className="justify-between text-[14px]"><span>{e.day}{e.note ? <span className={e.noClockOut ? "font-semibold text-coral" : "text-muted"}> · {e.note}</span> : null}</span><b className="tabular-nums">{e.hours} h</b></li>)}
        </ul>
        {!readOnly && t.status === "submitted" ? (
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
            {t.entries.some((e) => e.noClockOut) ? <span className="mr-auto text-[13px] text-coral">Fix the missing clock-out before approving.</span> : null}
            <Link href={`/timesheets?w=${t.weekStart}&fix=${t.employeeId}`} className="btn bs">Fix a day</Link>
            {t.entries.some((e) => e.noClockOut) ? null : <form action={decideTimesheet}><input type="hidden" name="id" value={String(t._id)} />{hidden}<Submit icon={<Check size={16} aria-hidden />} name="decision" value="approve">Approve</Submit></form>}
          </div>
        ) : null}
      </Card>
    );
  }
  const j = await Job.findById(item.id).lean();
  if (!j) return null;
  return (
    <Card>
      <Badge tone="teal">New role</Badge>
      <h2 className="mt-2 text-[22px]">{j.title}</h2>
      <p className="mt-1 text-[13px] text-muted">{j.department} · {j.location} · {j.places} place{j.places === 1 ? "" : "s"}</p>
      {j.description ? <p className="mt-4 text-[14px] leading-relaxed">{j.description}</p> : null}
      <dl className="kv mt-5"><div><dt>Pay range</dt><dd>{j.salaryRange || "—"}</dd></div><div><dt>Closes</dt><dd>{dshort(j.closesAt)}</dd></div></dl>
      <div className="mt-5 flex flex-wrap justify-end gap-2.5">
        <LinkBtn href={`/hiring/jobs/${j._id}/edit`}>Edit posting</LinkBtn>
        {!readOnly && j.status === "draft" ? <form action={approveJob}><input type="hidden" name="id" value={String(j._id)} />{hidden}<Submit icon={<Check size={16} aria-hidden />}>Approve and open</Submit></form> : null}
      </div>
    </Card>
  );
}
