import type { Metadata } from "next";
import Link from "next/link";
import { Award, CalendarDays, CalendarPlus, CheckSquare, Clock, GraduationCap, NotebookPen, Wallet } from "lucide-react";
import { Announcement, Attendance, Certificate, Cohort, Course, Employee, Goal, LeaveRequest, Logbook, MeetingRoom, Payslip, Task, type EmployeeDoc } from "@workforce/db";
import { Badge, Bar, Card, Kpi, KpiGrid, LinkBtn, PageHead, Table, Who } from "@/components/ui";
import { firstName, greeting, lagosDay, naira, nowMs, weekOf } from "@/lib/data";
import { week } from "@/lib/clock";
import { balances } from "@/lib/leave";
import { requireEmployee, type Ctx } from "@/lib/session";
import { dlong, dshort, tshort } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Home" };

/** Next pay date: the 28th of this month, or next month if that has passed. */
function nextPayday(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 28));
  if (d.getTime() < now.getTime() - 864e5) d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
}

/** B1 (staff) and B2 (interns): the signed-in person's own home. */
export default async function MePage() {
  const ctx = await requireEmployee();
  const e = ctx.employee;
  if (e.staffType === "intern" || e.staffType === "nysc" || e.staffType === "apprentice") return <InternHome ctx={ctx} e={e} />;
  if (e.staffType === "casual") return <LightHome ctx={ctx} e={e} />;
  const cid = ctx.company._id;
  const today = lagosDay();
  const [att, slip, tasks, courses, goals, notes, team] = await Promise.all([
    Attendance.findOne({ companyId: cid, employeeId: e._id, date: today }).lean(),
    Payslip.findOne({ companyId: cid, employeeId: e._id }).sort({ period: -1 }).lean(),
    Task.find({ companyId: cid, employeeId: e._id, done: false }).sort({ due: 1 }).lean(),
    Course.find({ companyId: cid, "enrolled.employeeId": e._id }).lean(),
    Goal.find({ companyId: cid, employeeId: e._id }).sort({ due: 1 }).limit(4).lean(),
    Announcement.find({ companyId: cid }).sort({ pinned: -1, createdAt: -1 }).limit(3).lean(),
    Employee.find({ companyId: cid, status: { $ne: "exited" }, _id: { $ne: e._id }, $or: [{ _id: e.managerId }, ...(e.managerId ? [{ managerId: e.managerId }] : []), { managerId: e._id }] }).limit(5).lean(),
  ]);
  const annual = balances(ctx.company, e).find((b) => b.key === "annual");
  const away = new Set((await LeaveRequest.find({ companyId: cid, employeeId: { $in: team.map((t) => t._id) }, status: "approved", start: { $lte: new Date() }, end: { $gte: new Date(new Date().toDateString()) } }).lean()).map((l) => String(l.employeeId)));
  const inToday = new Set((await Attendance.find({ companyId: cid, date: today, employeeId: { $in: team.map((t) => t._id) } }).lean()).map((a) => String(a.employeeId)));
  const myCourses = courses.map((c) => ({ c, mine: c.enrolled.find((x) => String(x.employeeId) === String(e._id)) })).filter((x) => !["done", "completed"].includes(x.mine?.status ?? ""));
  const overdue = myCourses.filter((x) => x.c.date && new Date(x.c.date) < new Date());
  const weekEnd = new Date(nowMs() + 7 * 864e5);

  return (
    <>
      <PageHead
        title={`${greeting()}, ${firstName(e.name)}`}
        sub={`${dlong(new Date()).replace(/^/, new Date().toLocaleDateString("en-GB", { weekday: "long", timeZone: "Africa/Lagos" }) + " ")}${att?.clockIn ? ` · clocked in at ${tshort(att.clockIn)}` : ""}`}
        actions={<>{(ctx.company.modules ?? []).includes("attendance") ? <LinkBtn href="/me/clock" icon={Clock}>{att?.clockIn && !att.clockOut ? "Clock out" : "Clock in"}</LinkBtn> : null}<LinkBtn href="/me/pay" icon={Wallet}>Payslips</LinkBtn><LinkBtn variant="p" href="/me/leave/new" icon={CalendarPlus}>Request leave</LinkBtn></>}
      />
      <KpiGrid>
        <Kpi icon={CalendarDays} label="Annual leave left" value={`${annual?.left ?? 0} days`} sub={`of ${annual?.days ?? 0} · ${annual?.taken ?? 0} used`} href="/me/leave" />
        <Kpi icon={Wallet} tone="gold" label="Next payday" value={dshort(nextPayday()).replace(/^/, nextPayday().toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }) + " ")} sub={slip ? `Last net pay ${naira(slip.net)}` : "No payslips yet"} href="/me/pay" />
        <Kpi icon={CheckSquare} tone="navy" label="Tasks to do" value={tasks.length} sub={`${tasks.filter((t) => t.due && new Date(t.due) <= weekEnd).length} due this week`} href="/me/tasks" />
        <Kpi icon={GraduationCap} tone={overdue.length ? "coral" : "green"} label="Training" value={overdue.length ? `${overdue.length} overdue` : `${myCourses.length} to do`} sub={myCourses[0]?.c.title ?? "Nothing assigned"} href="/me/training" />
      </KpiGrid>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="To do" action={<Link href="/me/tasks">All tasks</Link>}>
            {tasks.length ? (
              <ul className="list">
                {tasks.slice(0, 5).map((t) => (
                  <li key={String(t._id)} className="justify-between">
                    <span className="flex min-w-0 items-center gap-3"><span className="size-4 flex-none rounded border-2 border-[#c3cad5]" aria-hidden /><span className="min-w-0"><b className="block truncate text-[14px] font-semibold">{t.title}</b><span className="text-[12.5px] text-muted">{t.due ? `Due ${dshort(t.due)}` : t.source}</span></span></span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-[14px] text-muted">Nothing to do right now.</p>}
          </Card>
          <Card title="My team today">
            {team.length ? (
              <ul className="list">
                {team.map((t) => {
                  const status = away.has(String(t._id)) ? ["On leave", "gold"] : inToday.has(String(t._id)) ? ["In office", "teal"] : ["Not in yet", "gray"];
                  return <li key={String(t._id)} className="justify-between"><Who name={t.name} sub={String(t._id) === String(e.managerId) ? "Your manager" : t.jobTitle} /><Badge tone={status[1]}>{status[0]}</Badge></li>;
                })}
              </ul>
            ) : <p className="text-[14px] text-muted">Your team shows here once HR sets your manager.</p>}
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Announcements" action={<Link href="/announcements">All</Link>}>
            {notes.length ? <ul className="list">{notes.map((n) => <li key={String(n._id)} className="flex-col !items-start gap-0.5"><b className="text-[14px]">{n.title}</b><span className="text-[12.5px] text-muted">{n.author} · {dshort(n.createdAt as Date)}</span></li>)}</ul> : <p className="text-[14px] text-muted">No announcements yet.</p>}
          </Card>
          <Card title="My goals" action={<Link href="/me/reviews">Reviews</Link>}>
            {goals.length ? <ul className="flex flex-col gap-4">{goals.map((g) => <li key={String(g._id)}><div className="mb-1.5 flex justify-between gap-3 text-[13.5px]"><span className="truncate">{g.title}</span><b className="tabular-nums">{g.progress}%</b></div><Bar value={g.progress} label={g.title} /></li>)}</ul> : <p className="text-[14px] text-muted">No goals set yet.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}

async function InternHome({ ctx, e }: { ctx: Ctx; e: EmployeeDoc }) {
  const cid = ctx.company._id;
  const [cohort, mentor, books, certs, room] = await Promise.all([
    e.cohortId ? Cohort.findById(e.cohortId).lean() : null,
    e.mentorId ? Employee.findById(e.mentorId).select("name jobTitle").lean() : null,
    Logbook.find({ companyId: cid, employeeId: e._id }).sort({ week: -1 }).limit(6).lean(),
    Certificate.find({ companyId: cid, employeeId: e._id, revoked: false }).lean(),
    MeetingRoom.findOne({ companyId: cid }).sort({ nextMeeting: 1 }).lean(),
  ]);
  const weeks = cohort?.weeks ?? 24;
  const wk = Math.min(weeks, weekOf(e.startDate));
  const pct = Math.round((wk / weeks) * 100);
  const annual = balances(ctx.company, e).find((b) => b.key === "annual");
  const rot = e.rotations?.find((r) => (r.startWeek ?? 0) > wk);
  return (
    <>
      <PageHead
        title={`${greeting()}, ${firstName(e.name)}`}
        sub={[e.jobTitle, cohort?.name, e.school].filter(Boolean).join(" · ")}
        actions={<><LinkBtn href="/me/leave/new" icon={CalendarPlus}>Request leave</LinkBtn><LinkBtn variant="p" href="/me/logbook" icon={NotebookPen}>Today’s logbook entry</LinkBtn></>}
      />
      <section className="card">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><div className="eyebrow">Programme progress</div><div className="mt-1 font-display text-[22px] font-extrabold text-navy">Week {wk} of {weeks} · {pct}%</div></div>{rot ? <Badge tone="teal">Next: {rot.department} rotation from week {rot.startWeek}</Badge> : null}</div>
        <Bar value={pct} className="mt-3 !h-2.5" label="Programme progress" />
        <p className="mt-3 text-[13px] text-muted">Started {dlong(e.startDate)}{e.endDate ? ` · ends ${dlong(e.endDate)}` : ""}{mentor ? ` · mentor ${mentor.name}` : ""}{e.supervisor?.name ? ` · school supervisor ${e.supervisor.name}` : ""}</p>
      </section>
      <KpiGrid>
        <Kpi icon={CalendarDays} label="Programme" value={`Week ${wk}`} sub={e.endDate ? `Ends ${dlong(e.endDate)}` : `of ${weeks}`} />
        <Kpi icon={Wallet} tone="gold" label="Monthly stipend" value={naira(e.stipend || e.monthlyGross)} sub={`Next paid ${dshort(nextPayday())}`} href="/me/pay" />
        <Kpi icon={CalendarPlus} tone="navy" label="Leave days left" value={annual?.left ?? 0} sub={`of ${annual?.days ?? 0} for the programme`} href="/me/leave" />
        <Kpi icon={Award} tone="green" label="Certificates" value={certs.length} sub={certs[0]?.title ?? "None yet"} href="/me/training" />
      </KpiGrid>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title="Logbook sign-offs" pad={false}>
          <Table
            cols={[{ label: "Logbook week" }, { label: "Dates" }, { label: "Mentor" }, { label: "School supervisor" }, { label: "" }]}
            rows={books.map((b) => {
              const mentorTxt = b.mentorSignedAt ? `${firstName(b.mentorName ?? "Mentor")} signed` : b.submittedAt ? "Waiting" : "In progress";
              const school = b.schoolSignedAt ? "Signed" : b.mentorSignedAt ? "Waiting" : "Not sent yet";
              return {
                key: String(b._id), href: `/me/logbook?week=${b.week}`,
                cells: [<b key="w">Week {b.week}</b>, b.weekStart ? `${dshort(b.weekStart)}` : "—", <Badge key="m" tone={b.mentorSignedAt ? "teal" : "gold"}>{mentorTxt}</Badge>, <Badge key="s" tone={b.schoolSignedAt ? "teal" : "gray"}>{school}</Badge>, <Link key="o" href={`/me/logbook?week=${b.week}`} className="btn bs sm">Open</Link>],
                phone: { title: `Week ${b.week}`, sub: `Mentor: ${mentorTxt} · School: ${school}` },
              };
            })}
            empty="Your first logbook week starts on your first day."
          />
        </Card>
        <Card title="My mentor">
          {mentor ? (
            <>
              <Who name={mentor.name} sub={`${mentor.jobTitle} · your mentor`} size={44} />
              <div className="mt-4 flex flex-wrap gap-2.5"><LinkBtn small href="/messages">Message</LinkBtn>{room?.link ? <a className="btn bs sm" href={room.link} target="_blank" rel="noreferrer">Join room</a> : null}</div>
              {room?.nextMeeting ? <p className="mt-4 text-[13px] text-muted">Next check-in: {dshort(room.nextMeeting)}, {tshort(room.nextMeeting)}</p> : null}
            </>
          ) : <p className="text-[14px] text-muted">HR will add your mentor soon.</p>}
        </Card>
      </div>
    </>
  );
}

/** Casual and site workers: a short home with big buttons that works on slow networks (phone design LightHome). */
async function LightHome({ ctx, e }: { ctx: Ctx; e: EmployeeDoc }) {
  const cid = ctx.company._id;
  const [att, w, note, slips] = await Promise.all([
    Attendance.findOne({ companyId: cid, employeeId: e._id, date: lagosDay() }).lean(),
    week(cid, e._id),
    Announcement.findOne({ companyId: cid }).sort({ pinned: -1, createdAt: -1 }).lean(),
    Payslip.find({ companyId: cid, employeeId: e._id }).sort({ period: -1 }).limit(1).lean(),
  ]);
  const byDay = new Map(w.rows.map((r) => [r.date, r]));
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <PageHead title={`Hello, ${firstName(e.name)}`} sub={e.jobTitle} />
      <Link href="/me/clock" className="btn bp h-16 text-[18px]"><Clock size={22} aria-hidden />{att?.clockIn && !att.clockOut ? `Clock out · in since ${tshort(att.clockIn)}` : att?.clockOut ? "Done for today" : `Clock in · you start at ${ctx.company.workStarts || "08:00"}`}</Link>
      <div className="grid grid-cols-2 gap-3">
        <Link href="/me/pay" className="card flex flex-col gap-1 text-inherit no-underline"><Wallet size={22} className="text-teal" aria-hidden /><b className="text-[15px]">My pay</b><span className="text-[13px] text-muted">{slips[0] ? `Last: ${naira(slips[0].net)}` : "No payslips yet"}</span></Link>
        <Link href="/me/leave/new" className="card flex flex-col gap-1 text-inherit no-underline"><CalendarPlus size={22} className="text-teal" aria-hidden /><b className="text-[15px]">Ask for a day off</b><span className="text-[13px] text-muted">Unpaid leave</span></Link>
      </div>
      <Card title="This week">
        <ol className="grid grid-cols-6 gap-2 text-center">{days.map((d, i) => { const r = byDay.get(lagosDay(new Date(+w.monday + i * 864e5))); return <li key={d} className={r?.clockIn ? "rounded-[10px] bg-teal-50 py-2" : "rounded-[10px] bg-surface py-2"}><span className="block text-[12px] text-muted">{d}</span><b className={r?.clockIn ? "text-[13px] text-teal" : "text-[13px] text-[#9aa3b2]"}>{r?.clockIn ? "In" : "—"}</b></li>; })}</ol>
      </Card>
      {note ? <Card title="From HR"><b className="block text-[14.5px]">{note.title}</b><p className="mt-1 text-[14px] text-[#3a4456]">{note.body}</p></Card> : null}
      <p className="text-center text-[12.5px] text-muted">Questions? Call HR{ctx.company.phone ? ` on ${ctx.company.phone}` : ""}.</p>
    </div>
  );
}
