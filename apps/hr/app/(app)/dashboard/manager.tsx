// apps/hr/app/(app)/dashboard/manager.tsx
import Link from "next/link";
import { CalendarDays, ClipboardCheck, Inbox, NotebookPen, Star, Users } from "lucide-react";
import { Attendance, Employee, LeaveRequest, Logbook, Project, Review, ReviewCycle, Timesheet } from "@workforce/db";
import { formatDate } from "@workforce/ui";
import { Badge, Card, Kpi, KpiGrid, LinkBtn, PageHead, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { firstName, greeting, lagosDay } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { decideLeave, decideTimesheet } from "../approvals/actions";

/** Design A3: a manager's view of their team. */
export async function ManagerDashboard({ ctx }: { ctx: Ctx }) {
  const cid = ctx.company._id;
  const me = ctx.employee?._id;
  const now = new Date();
  const team = me ? await Employee.find({ companyId: cid, $or: [{ managerId: me }, { mentorId: me }], status: { $ne: "exited" } }).sort({ name: 1 }).lean() : [];
  const ids = team.map((t) => t._id);
  const [leaves, pendingLeave, sheets, att, cycle, logbooks, projects] = await Promise.all([
    LeaveRequest.find({ companyId: cid, employeeId: { $in: ids }, status: "approved", start: { $lte: now }, end: { $gte: new Date(now.toDateString()) } }).lean(),
    LeaveRequest.find({ companyId: cid, employeeId: { $in: ids }, status: "pending" }).sort({ createdAt: 1 }).lean(),
    Timesheet.find({ companyId: cid, employeeId: { $in: ids }, status: "submitted" }).lean(),
    Attendance.find({ companyId: cid, employeeId: { $in: ids }, date: lagosDay() }).lean(),
    ReviewCycle.findOne({ companyId: cid, status: "open" }).sort({ end: 1 }).lean(),
    Logbook.find({ companyId: cid, employeeId: { $in: ids }, submittedAt: { $ne: null }, mentorSignedAt: null }).lean(),
    Project.find({ companyId: cid, "members.employeeId": { $in: ids }, status: { $ne: "done" } }).sort({ end: 1 }).limit(4).lean(),
  ]);
  const reviews = cycle ? await Review.find({ companyId: cid, cycleId: cycle._id, employeeId: { $in: ids } }).lean() : [];
  const byId = new Map(team.map((t) => [String(t._id), t]));
  const away = new Map(leaves.map((l) => [String(l.employeeId), l]));
  const inToday = new Map(att.map((a) => [String(a.employeeId), a]));
  const reviewsDue = cycle ? team.filter((t) => !reviews.some((r) => String(r.employeeId) === String(t._id) && r.kind === "manager" && r.status === "submitted")).length : 0;
  const depts = [...new Set(team.map((t) => t.department).filter(Boolean))];

  return (
    <>
      <PageHead
        title={`${greeting()}, ${firstName(ctx.employee?.name ?? ctx.user.name)}`}
        sub={`${depts.length ? `${depts.join(" and ")} team` : "Your team"} · ${team.length} ${team.length === 1 ? "person" : "people"}`}
        actions={<LinkBtn href="/leave/calendar" icon={CalendarDays}>Team calendar</LinkBtn>}
      />
      <KpiGrid>
        <Kpi icon={Users} label="My team" value={team.length} sub={`${team.length - away.size} in today · ${away.size} away`} />
        <Kpi icon={Inbox} tone="gold" label="Requests to approve" value={pendingLeave.length + sheets.length} sub={pendingLeave[0] ? `Oldest from ${formatDate(pendingLeave[0].createdAt as unknown as string)}` : "All caught up"} href="/approvals" />
        <Kpi icon={Star} tone="navy" label="Reviews due" value={reviewsDue} sub={cycle ? `${cycle.name} closes ${formatDate(cycle.end).replace(/ \d{4}$/, "")}` : "No review cycle open"} href="/performance" />
        <Kpi icon={NotebookPen} tone="green" label="Intern logbooks" value={logbooks.length} sub={logbooks[0] ? `${byId.get(String(logbooks[0].employeeId))?.name ?? ""} · week ${logbooks[0].week}` : "Nothing to sign"} href="/interns" />
      </KpiGrid>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card title="Requests from your team" action={<Link href="/approvals" className="text-[13px] font-semibold no-underline">See all</Link>}>
          <ul className="list">
            {pendingLeave.map((l) => {
              const p = byId.get(String(l.employeeId));
              return (
                <li key={String(l._id)} className="flex-wrap">
                  <Who name={p?.name ?? "Staff"} sub={`${l.type[0]!.toUpperCase()}${l.type.slice(1)} leave · ${formatDate(l.start).replace(/ \d{4}$/, "")}–${formatDate(l.end).replace(/ \d{4}$/, "")} · ${l.days} day${l.days === 1 ? "" : "s"}`} />
                  <form action={decideLeave} className="ml-auto flex gap-2">
                    <input type="hidden" name="id" value={String(l._id)} /><input type="hidden" name="back" value="/dashboard" />
                    <Submit small variant="d" name="decision" value="decline" pending="…">Decline</Submit>
                    <Submit small name="decision" value="approve" pending="…">Approve</Submit>
                  </form>
                </li>
              );
            })}
            {sheets.map((s) => {
              const p = byId.get(String(s.employeeId));
              return (
                <li key={String(s._id)} className="flex-wrap">
                  <Who name={p?.name ?? "Staff"} sub={`Timesheet · week of ${s.weekStart} · ${s.totalHours} hours`} />
                  <div className="ml-auto flex gap-2">
                    <Link href={`/timesheets?w=${s.weekStart}&fix=${s.employeeId}`} className={s.entries.some((e) => e.noClockOut) ? "btn bp h-8! px-3! text-[13px]!" : "btn bs h-8! px-3! text-[13px]!"}>{s.entries.some((e) => e.noClockOut) ? "Fix missing clock-out" : "Fix a day"}</Link>
                    {s.entries.some((e) => e.noClockOut) ? null : (
                      <form action={decideTimesheet}>
                        <input type="hidden" name="id" value={String(s._id)} /><input type="hidden" name="back" value="/dashboard" />
                        <Submit small name="decision" value="approve" pending="…">Approve</Submit>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
            {!pendingLeave.length && !sheets.length ? <li className="text-muted">No requests waiting. Nice.</li> : null}
          </ul>
        </Card>
        <Card title="Who is in today">
          <ul className="list">
            {team.map((t) => {
              const l = away.get(String(t._id));
              const a = inToday.get(String(t._id));
              const [txt, tone] = l ? [l.type === "sick" ? "Sick leave" : `On leave until ${formatDate(l.end).replace(/ \d{4}$/, "")}`, "gold"] : a?.clockIn ? [a.method === "location" ? "Clocked in on site" : "In office", "teal"] : ["Not clocked in", "gray"];
              return <li key={String(t._id)}><Who name={t.name} sub={t.jobTitle} href={`/people/${t._id}`} /><Badge tone={tone} className="ml-auto">{txt}</Badge></li>;
            })}
            {!team.length ? <li className="text-muted">Nobody reports to you yet.</li> : null}
          </ul>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={cycle ? `${cycle.name} reviews` : "Reviews"} action={cycle ? <Link href="/performance" className="text-[13px] font-semibold no-underline">Start review</Link> : null}>
          <ul className="list">
            {team.slice(0, 6).map((t) => {
              const mine = reviews.filter((r) => String(r.employeeId) === String(t._id));
              const mgr = mine.find((r) => r.kind === "manager");
              const self = mine.find((r) => r.kind === "self");
              const [txt, tone] = mgr?.status === "submitted" ? [`Rated ${mgr.overall?.toFixed(1) ?? "—"}`, "teal"] : self?.status === "submitted" ? ["Self-review done", "navy"] : ["Not started", "gray"];
              return <li key={String(t._id)}><Who name={t.name} sub={cycle ? `Due ${formatDate(cycle.end).replace(/ \d{4}$/, "")}` : t.jobTitle} href={mgr ? `/performance/reviews/${mgr._id}` : `/performance?person=${t._id}`} /><Badge tone={tone} className="ml-auto">{txt}</Badge></li>;
            })}
          </ul>
        </Card>
        <Card title="Team projects">
          <ul className="list">
            {projects.map((p) => (
              <li key={String(p._id)}><ClipboardCheck size={18} className="text-muted" aria-hidden /><Link href={`/projects/${p._id}`} className="min-w-0 flex-1 text-inherit no-underline"><b className="block font-semibold">{p.name}</b><span className="text-[12.5px] text-muted">Due {formatDate(p.end)} · {p.members.length} people</span></Link><span className="text-[13px] font-semibold">{p.progress}%</span></li>
            ))}
            {!projects.length ? <li className="text-muted">No projects with your team.</li> : null}
          </ul>
        </Card>
      </div>
    </>
  );
}
