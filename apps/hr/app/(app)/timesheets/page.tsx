import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, Check, ChevronLeft, ChevronRight, Clock, Download, Inbox } from "lucide-react";
import { Attendance, Employee, Timesheet } from "@workforce/db";
import { Badge, Kpi, KpiGrid, PageHead, Table, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { sp, statusOf, teamIds } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { approveAllTimesheets, decideTimesheet } from "../approvals/actions";

export const instant = false;
export const metadata: Metadata = { title: "Timesheets" };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const iso = (d: Date) => d.toISOString().slice(0, 10);
function monday(d: Date) { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; }

/** G3: hours by person for one week, with overtime and approvals. */
export default async function TimesheetsPage({ searchParams }: PageProps<"/timesheets">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const w = sp((await searchParams).w);
  const cid = ctx.company._id;
  const team = await teamIds(ctx);
  const scope = team ? { employeeId: { $in: team } } : {};
  const latest = await Timesheet.findOne({ companyId: cid, ...scope }).sort({ weekStart: -1 }).lean();
  const start = /^\d{4}-\d{2}-\d{2}$/.test(w) ? monday(new Date(`${w}T00:00:00Z`)) : latest ? new Date(`${latest.weekStart}T00:00:00Z`) : monday(new Date());
  const week = iso(start);
  const prev = iso(new Date(start.getTime() - 7 * 864e5)), next = iso(new Date(start.getTime() + 7 * 864e5));
  const end = new Date(start.getTime() + 6 * 864e5);
  const sheets = await Timesheet.find({ companyId: cid, ...scope, weekStart: week }).lean();
  const people = new Map((await Employee.find({ _id: { $in: sheets.map((s) => s.employeeId) } }).select("name jobTitle").lean()).map((p) => [String(p._id), p]));
  const late = await Attendance.countDocuments({ companyId: cid, ...scope, date: { $gte: week, $lte: iso(end) }, late: true });
  const hours = sheets.reduce((a, s) => a + (s.totalHours ?? 0), 0);
  const ot = sheets.reduce((a, s) => a + Math.max(0, (s.totalHours ?? 0) - 40), 0);
  const waiting = sheets.filter((s) => s.status === "submitted");
  const label = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const canDecide = ctx.role !== "auditor";
  return (
    <>
      <PageHead
        title="Timesheets"
        sub={`Week of ${start.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`}
        crumbs={[{ label: "Time & pay" }, { label: "Timesheets" }]}
        actions={<>
          <div className="flex items-center gap-1"><Link href={`/timesheets?w=${prev}`} aria-label="Previous week" className="btn bs px-2.5!"><ChevronLeft size={16} aria-hidden /></Link><span className="min-w-28 text-center text-[14px] font-semibold">{label(start)} – {label(end)}</span><Link href={`/timesheets?w=${next}`} aria-label="Next week" className="btn bs px-2.5!"><ChevronRight size={16} aria-hidden /></Link></div>
          <a href={`/api/export/timesheets?w=${week}`} className="btn bs"><Download size={16} aria-hidden />Export</a>
          {canDecide && waiting.length ? <form action={approveAllTimesheets}><input type="hidden" name="ids" value={waiting.map((s) => String(s._id)).join(",")} /><input type="hidden" name="back" value={`/timesheets?w=${week}`} /><Submit icon={<Check size={16} aria-hidden />}>Approve {waiting.length} waiting</Submit></form> : null}
        </>}
      />
      <KpiGrid>
        <Kpi icon={Clock} label="Hours logged" value={`${hours} h`} sub={`${sheets.length} people this week`} />
        <Kpi icon={AlarmClock} tone="gold" label="Overtime" value={`${ot} h`} sub="Paid at 1.5× with this month’s pay" />
        <Kpi icon={AlarmClock} tone="coral" label="Late clock-ins" value={late} sub="From the kiosk and app" href="/attendance" />
        <Kpi icon={Inbox} tone="navy" label="Waiting for approval" value={waiting.length} sub="Approve by Friday for payroll" />
      </KpiGrid>
      <Table
        caption="Timesheets"
        cols={[{ label: "Person" }, ...DAYS.map((d, i) => ({ label: `${d} ${new Date(start.getTime() + i * 864e5).getUTCDate()}`, num: true, hide: "lg" as const })), { label: "Total", num: true }, { label: "Overtime", num: true }, { label: "Status" }, { label: "" }]}
        rows={sheets.map((s) => {
          const p = people.get(String(s.employeeId));
          const h = (d: string) => s.entries.find((e) => e.day === d)?.hours;
          const [st, tone] = statusOf(s.status === "submitted" ? "pending" : s.status === "rejected" ? "rejected" : s.status);
          const o = Math.max(0, (s.totalHours ?? 0) - 40);
          const act = canDecide && s.status === "submitted" ? <form action={decideTimesheet} className="flex gap-1.5"><input type="hidden" name="id" value={String(s._id)} /><input type="hidden" name="back" value={`/timesheets?w=${week}`} /><Submit small variant="d" name="decision" value="reject" pending="…">Send back</Submit><Submit small name="decision" value="approve" pending="…">Approve</Submit></form> : null;
          return {
            key: String(s._id),
            cells: [<Who key="w" name={p?.name ?? "Staff"} sub={p?.jobTitle} size={30} />, ...DAYS.map((d) => h(d) ?? "—"), <b key="t">{s.totalHours} h</b>, o ? <span key="o" className="font-semibold text-gold-800">{o} h</span> : "—", <Badge key="s" tone={tone}>{s.status === "submitted" ? "Waiting" : st}</Badge>, act],
            phone: { title: p?.name ?? "Staff", sub: `${s.totalHours} h${o ? ` · ${o} h overtime` : ""}`, right: <Badge tone={tone}>{s.status === "submitted" ? "Waiting" : st}</Badge>, meta: act ?? undefined },
          };
        })}
        empty="No timesheets for this week."
      />
    </>
  );
}
