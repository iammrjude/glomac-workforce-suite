// apps/hr/app/(app)/timesheets/page.tsx
import type { Metadata } from "next";
import type { Types } from "mongoose";
import Link from "next/link";
import { AlarmClock, Check, ChevronLeft, ChevronRight, Clock, Download, Inbox, PenLine } from "lucide-react";
import { Attendance, Employee, overtime, rulesOf, Timesheet, WEEK_DAYS } from "@workforce/db";
import { Badge, Kpi, KpiGrid, PageHead, Table, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { Dialog } from "@/components/dialog";
import { sp, teamIds } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { approveAllTimesheets, decideTimesheet, fixClockOut } from "../approvals/actions";

export const instant = false;
export const metadata: Metadata = { title: "Timesheets" };

const iso = (d: Date) => d.toISOString().slice(0, 10);
function monday(d: Date) { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; }
const tm = (d?: Date | null) => (d ? new Date(d).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" }) : "");
const hhmm = (d: Date) => new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Lagos" });
const hrs = (h: number) => (Number.isInteger(h) ? `${h}` : h.toFixed(2).replace(/0$/, ""));

/** In progress while the week runs, Waiting once it's over, then Approved (locked). */
const STATUS: Record<string, [string, string]> = { draft: ["In progress", "sky"], submitted: ["Waiting", "gold"], approved: ["Approved", "teal"], rejected: ["Sent back", "coral"] };

/** G3: hours by person for one week, built from clock-ins, with overtime, approvals and "Fix a day". */
export default async function TimesheetsPage({ searchParams }: PageProps<"/timesheets">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const q = await searchParams;
  const w = sp(q.w), fixId = sp(q.fix);
  const cid = ctx.company._id;
  const team = await teamIds(ctx);
  const scope = team ? { employeeId: { $in: team } } : {};
  const start = /^\d{4}-\d{2}-\d{2}$/.test(w) ? monday(new Date(`${w}T00:00:00Z`)) : monday(new Date());
  const week = iso(start);
  const prev = iso(new Date(start.getTime() - 7 * 864e5)), next = iso(new Date(start.getTime() + 7 * 864e5));
  const end = new Date(start.getTime() + 6 * 864e5);
  const here = `/timesheets?w=${week}`;
  const sheets = await Timesheet.find({ companyId: cid, ...scope, weekStart: week }).lean();
  const people = new Map((await Employee.find({ _id: { $in: sheets.map((s) => s.employeeId) } }).select("name jobTitle").lean()).map((p) => [String(p._id), p]));
  const late = await Attendance.countDocuments({ companyId: cid, ...scope, date: { $gte: week, $lte: iso(end) }, late: true });
  const hours = sheets.reduce((a, s) => a + (s.totalHours ?? 0), 0);
  const rules = rulesOf(ctx.company);
  const ot = sheets.reduce((a, s) => a + overtime(s.totalHours ?? 0, rules.overtimeAfterHours), 0);
  const missing = (s: (typeof sheets)[number]) => s.entries.filter((e) => e.noClockOut).length;
  const waiting = sheets.filter((s) => s.status === "submitted");
  const ready = waiting.filter((s) => !missing(s));
  const needFix = sheets.filter((s) => s.status !== "approved" && missing(s)).length;
  const label = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const canDecide = ctx.role !== "auditor";
  /* Saturday and Sunday only show when someone clocked in on them. */
  const showDays = WEEK_DAYS.map((d, i) => ({ d, i })).filter(({ d, i }) => i < 5 || sheets.some((s) => s.entries.some((e) => e.day === d)));
  const fixSheet = canDecide && fixId ? sheets.find((s) => String(s.employeeId) === fixId && s.status !== "approved") : undefined;

  return (
    <>
      <PageHead
        title="Timesheets"
        sub={`Week of ${start.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} · hours come from clock-ins`}
        crumbs={[{ label: "Time & pay" }, { label: "Timesheets" }]}
        actions={<>
          <div className="flex items-center gap-1"><Link href={`/timesheets?w=${prev}`} aria-label="Previous week" className="btn bs px-2.5!"><ChevronLeft size={16} aria-hidden /></Link><span className="min-w-28 text-center text-[14px] font-semibold">{label(start)} – {label(end)}</span><Link href={`/timesheets?w=${next}`} aria-label="Next week" className="btn bs px-2.5!"><ChevronRight size={16} aria-hidden /></Link></div>
          <a href={`/api/export/timesheets?w=${week}`} className="btn bs"><Download size={16} aria-hidden />Export</a>
          {canDecide && ready.length ? <form action={approveAllTimesheets}><input type="hidden" name="ids" value={ready.map((s) => String(s._id)).join(",")} /><input type="hidden" name="back" value={here} /><Submit icon={<Check size={16} aria-hidden />}>Approve {ready.length} waiting</Submit></form> : null}
        </>}
      />
      <KpiGrid>
        <Kpi icon={Clock} label="Hours logged" value={`${hrs(hours)} h`} sub={`${sheets.length} ${sheets.length === 1 ? "person" : "people"} this week`} />
        <Kpi icon={AlarmClock} tone="gold" label="Overtime" value={`${hrs(ot)} h`} sub={`Over ${rules.overtimeAfterHours} h a week · paid at ${rules.overtimeRate}×`} />
        <Kpi icon={AlarmClock} tone="coral" label="Late clock-ins" value={late} sub="From the kiosk and app" href="/attendance" />
        <Kpi icon={Inbox} tone="navy" label="Waiting for approval" value={waiting.length} sub={needFix ? `${needFix} with a missing clock-out` : "Approve before running payroll"} />
      </KpiGrid>
      <Table
        caption="Timesheets"
        cols={[{ label: "Person" }, ...showDays.map(({ d, i }) => ({ label: `${d} ${new Date(start.getTime() + i * 864e5).getUTCDate()}`, num: true, hide: "lg" as const })), { label: "Total", num: true }, { label: "Overtime", num: true }, { label: "Status" }, { label: "" }]}
        rows={sheets.map((s) => {
          const p = people.get(String(s.employeeId));
          const cell = (d: string) => {
            const e = s.entries.find((x) => x.day === d);
            if (!e) return "—";
            if (e.noClockOut) return <span key={d} className="font-semibold text-coral" title="No clock-out">Missing</span>;
            if (e.note === "Clocked in") return <span key={d} className="text-teal">In</span>;
            return hrs(e.hours ?? 0);
          };
          const [st, tone] = STATUS[s.status] ?? ["—", "gray"];
          const o = overtime(s.totalHours ?? 0, rules.overtimeAfterHours), m = missing(s);
          const fixable = canDecide && s.status !== "approved" && s.entries.length > 0;
          const act = canDecide ? (
            <div className="flex items-center justify-end gap-1.5">
              {fixable ? (m
                ? <Link href={`${here}&fix=${s.employeeId}`} scroll={false} className="btn bp h-8! px-3! text-[13px]!"><PenLine size={14} aria-hidden />Fix</Link>
                : <Link href={`${here}&fix=${s.employeeId}`} scroll={false} aria-label={`Fix a day for ${p?.name ?? "this person"}`} title="Fix a day" className="btn bs size-8! p-0!"><PenLine size={14} aria-hidden /></Link>) : null}
              {s.status === "submitted" && !m ? <form action={decideTimesheet}><input type="hidden" name="id" value={String(s._id)} /><input type="hidden" name="back" value={here} /><Submit small name="decision" value="approve" pending="…">Approve</Submit></form> : null}
            </div>
          ) : null;
          const badge = <Badge key="s" tone={m && s.status !== "approved" ? "coral" : tone}>{m && s.status !== "approved" ? `${m} missing clock-out${m === 1 ? "" : "s"}` : st}</Badge>;
          return {
            key: String(s._id),
            cells: [<Who key="w" name={p?.name ?? "Staff"} sub={p?.jobTitle} size={30} />, ...showDays.map(({ d }) => cell(d)), <b key="t">{hrs(s.totalHours ?? 0)} h</b>, o ? <span key="o" className="font-semibold text-gold-800">{hrs(o)} h</span> : "—", badge, act],
            phone: { title: p?.name ?? "Staff", sub: `${hrs(s.totalHours ?? 0)} h${o ? ` · ${hrs(o)} h overtime` : ""}`, right: badge, meta: act ?? undefined },
          };
        })}
        empty="No timesheets for this week yet. They fill in by themselves when staff clock in and out."
      />
      {fixSheet ? <FixDay sheet={fixSheet} name={people.get(String(fixSheet.employeeId))?.name ?? "Staff"} week={week} close={here} /> : null}
    </>
  );
}

/** "Fix a day": set a missing clock-out, or correct a wrong one. The clock-in never changes. */
async function FixDay({ sheet, name, week, close }: { sheet: { companyId: Types.ObjectId; employeeId: Types.ObjectId }; name: string; week: string; close: string }) {
  const end = iso(new Date(new Date(`${week}T00:00:00Z`).getTime() + 6 * 864e5));
  const days = (await Attendance.find({ companyId: sheet.companyId, employeeId: sheet.employeeId, date: { $gte: week, $lte: end }, clockIn: { $ne: null } }).sort({ date: 1 }).lean());
  const first = days.find((d) => !d.clockOut) ?? days[0];
  const dayName = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  const shortDay = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <Dialog title={`Fix a day · ${name}`} sub="Set the time they left. Their hours update straight away and they get a notification." close={close} icon={PenLine} width={520}>
      <ul className="list mb-5">
        {days.map((d) => (
          <li key={d.date} className="justify-between text-[14px]">
            <span>{dayName(d.date)}</span>
            <span className="tabular-nums">In {tm(d.clockIn)} · {d.clockOut ? <>out {tm(d.clockOut)}</> : <b className="text-coral">no clock-out</b>}{d.editedBy ? <span className="text-muted"> · fixed by {d.editedBy}</span> : null}</span>
          </li>
        ))}
      </ul>
      {days.length ? (
        <form action={fixClockOut} className="flex flex-col gap-4 border-t border-line pt-4">
          <input type="hidden" name="employee" value={String(sheet.employeeId)} />
          <input type="hidden" name="back" value={close} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field"><label htmlFor="fix-date">Day</label>
              <select id="fix-date" name="date" className="inp" defaultValue={first?.date}>
                {days.map((d) => <option key={d.date} value={d.date}>{shortDay(d.date)}{d.clockOut ? "" : " · no clock-out"}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="fix-time">Time they left</label><input id="fix-time" name="time" type="time" required className="inp" defaultValue={first?.clockOut ? hhmm(first.clockOut) : ""} /></div>
          </div>
          <p className="text-[13px] text-muted">Only the clock-out can be changed, not the clock-in. Your name is saved with the change.</p>
          <div className="flex justify-end gap-2.5"><Link href={close} className="btn bs">Cancel</Link><Submit>Save clock-out</Submit></div>
        </form>
      ) : <p className="text-[14px] text-muted">They didn’t clock in this week, so there’s nothing to fix.</p>}
    </Dialog>
  );
}
