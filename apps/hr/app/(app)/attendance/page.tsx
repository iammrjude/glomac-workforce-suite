// apps/hr/app/(app)/attendance/page.tsx
import Link from "next/link";
import type { Metadata } from "next";
import { AlarmClock, CalendarCheck, Clock, Download, MapPin, UserX } from "lucide-react";
import { Attendance, Employee, LeaveRequest, rulesOf } from "@workforce/db";
import { Card, Kpi, KpiGrid, PageHead, Table, Who } from "@/components/ui";
import { ConfirmSubmit } from "@/components/client";
import { stopKiosk } from "@/app/kiosk/actions";
import { AutoSubmitSelect } from "@/components/client";
import { lagosDay, sp, teamIds } from "@/lib/data";
import { publicHolidays } from "@/lib/holidays";
import { requireRole } from "@/lib/session";

export const instant = false;
export const metadata: Metadata = { title: "Attendance report" };

const hm = (mins: number) => `${Math.floor(mins / 60)}:${String(Math.round(mins % 60)).padStart(2, "0")}`;
const lagosMins = (d: Date) => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d); return Number(p.find((x) => x.type === "hour")?.value) * 60 + Number(p.find((x) => x.type === "minute")?.value); };

/** G4: who came in, who was late and who was absent this month. */
/** A kiosk photo thumbnail. A plain <img>: the photo is private and must not be cached or resized by next/image. */
function Thumb({ src, alt }: { src: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={40} height={30} className="h-7.5 w-10 rounded-md object-cover ring-1 ring-line" />;
}

const tm = (d?: Date | null) => (d ? new Date(d).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" }) : "—");

export default async function AttendancePage({ searchParams }: PageProps<"/attendance">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const q = await searchParams;
  const loc = sp(q.loc);
  const now = new Date();
  const y = now.getUTCFullYear(), m = now.getUTCMonth();
  const from = `${y}-${String(m + 1).padStart(2, "0")}-01`, to = now.toISOString().slice(0, 10);
  const team = await teamIds(ctx);
  const people = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" }, ...(team ? { _id: { $in: team } } : {}), ...(loc ? { location: loc } : {}) }).select("name jobTitle location staffType").sort({ name: 1 }).lean();
  const ids = people.map((p) => p._id);
  const [att, leave, locs] = await Promise.all([
    Attendance.find({ companyId: ctx.company._id, employeeId: { $in: ids }, date: { $gte: from, $lte: to } }).lean(),
    LeaveRequest.find({ companyId: ctx.company._id, employeeId: { $in: ids }, status: "approved", start: { $lte: now }, end: { $gte: new Date(`${from}T00:00:00Z`) } }).lean(),
    Employee.distinct("location", { companyId: ctx.company._id }),
  ]);
  const hol = new Set(publicHolidays(y).map((h) => h.date.toISOString().slice(0, 10)));
  const workdays: string[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= now; d.setUTCDate(d.getUTCDate() + 1)) { const k = d.toISOString().slice(0, 10); if (d.getUTCDay() % 6 !== 0 && !hol.has(k)) workdays.push(k); }
  const rows = people.map((p) => {
    const mine = att.filter((a) => String(a.employeeId) === String(p._id));
    const leaveDays = new Set(workdays.filter((d) => leave.some((l) => String(l.employeeId) === String(p._id) && new Date(l.start).toISOString().slice(0, 10) <= d && new Date(l.end).toISOString().slice(0, 10) >= d)));
    const present = new Set(mine.map((a) => a.date));
    const absent = workdays.filter((d) => d < to && !present.has(d) && !leaveDays.has(d)).length;
    const ins = mine.filter((a) => a.clockIn).map((a) => lagosMins(new Date(a.clockIn!)));
    return { p, present: present.size, late: mine.filter((a) => a.late).length, absent, leave: leaveDays.size, avg: ins.length ? ins.reduce((a, b) => a + b, 0) / ins.length : 0 };
  });
  const totalPossible = rows.reduce((a, r) => a + r.present + r.absent, 0);
  const rate = totalPossible ? (rows.reduce((a, r) => a + r.present, 0) / totalPossible) * 100 : 100;
  const allIns = rows.filter((r) => r.avg).map((r) => r.avg);
  const month = now.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Lagos" });
  const rules = rulesOf(ctx.company);
  /* One day's clock-ins, with how each person clocked in (kiosk, or phone and where), and kiosk photos. */
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp(q.day)) ? sp(q.day) : lagosDay(now);
  const seePhotos = ctx.role === "owner" || ctx.role === "hr" || ctx.role === "manager";
  const dayRows = (await Attendance.find({ companyId: ctx.company._id, employeeId: { $in: ids }, date: day, clockIn: { $ne: null } }).sort({ clockIn: 1 }).lean())
    .map((a) => ({ a, p: people.find((x) => String(x._id) === String(a.employeeId)) }));
  const prevDay = new Date(`${day}T12:00:00Z`); prevDay.setUTCDate(prevDay.getUTCDate() - 1);
  const nextDay = new Date(`${day}T12:00:00Z`); nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  const dayHref = (d: Date) => `/attendance?day=${d.toISOString().slice(0, 10)}${loc ? `&loc=${encodeURIComponent(loc)}` : ""}#day`;
  const how = (a: (typeof dayRows)[number]["a"], g?: { branch?: string | null; distance?: number | null } | null) => a.method === "location" || g ? <span className="inline-flex items-center gap-1 text-[12.5px] text-muted"><MapPin size={13} aria-hidden />Phone{g?.branch ? ` · at ${g.branch}${typeof g.distance === "number" ? ` (${g.distance} m)` : ""}` : ""}</span> : <span className="text-[12.5px] text-muted">{a.method === "kiosk" ? "Kiosk" : a.method === "app" ? "Phone" : "Fixed by HR"}</span>;
  const photo = (a: (typeof dayRows)[number]["a"], k: "in" | "out") => {
    const st = k === "in" ? a.photoIn : a.photoOut;
    if (!seePhotos || !st) return null;
    if (st === "missing") return <span key={k} className="rounded-full bg-coral-50 px-2 py-0.5 text-[11.5px] font-semibold text-coral">No photo</span>;
    return <a key={k} href={`/api/attendance-photo?e=${a.employeeId}&d=${a.date}&k=${k}`} target="_blank" rel="noreferrer" title={`Photo at clock-${k}`}><Thumb src={`/api/attendance-photo?e=${a.employeeId}&d=${a.date}&k=${k}`} alt={`Clock-${k} photo`} /></a>;
  };
  return (
    <>
      <PageHead
        title="Attendance report"
        sub={`${month} · 1–${now.getUTCDate()} ${now.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })} · ${loc || "all locations"}`}
        crumbs={[{ label: "Time & pay" }, { label: "Attendance" }]}
        actions={<><form><AutoSubmitSelect name="loc" value={loc} label="Location" options={[["", "All locations"], ...locs.filter(Boolean).map((l): [string, string] => [l, l])]} /></form><a href={`/api/export/attendance${loc ? `?loc=${encodeURIComponent(loc)}` : ""}`} className="btn bs"><Download size={16} aria-hidden />Export to Excel</a></>}
      />
      <KpiGrid>
        <Kpi icon={CalendarCheck} label="Attendance rate" value={`${rate.toFixed(1)}%`} sub="Working days present" />
        <Kpi icon={AlarmClock} tone="gold" label="Late arrivals" value={rows.reduce((a, r) => a + r.late, 0)} sub={`More than ${rules.lateAfterMinutes} min after ${ctx.company.workStarts || "08:00"}`} />
        <Kpi icon={UserX} tone="coral" label="Absent without leave" value={rows.reduce((a, r) => a + r.absent, 0)} sub="Days, so far this month" />
        <Kpi icon={Clock} tone="navy" label="Average clock-in" value={allIns.length ? `${hm(allIns.reduce((a, b) => a + b, 0) / allIns.length)} am` : "—"} sub="Lagos time" />
      </KpiGrid>
      <Table
        caption="Attendance by person"
        cols={[{ label: "Person" }, { label: "Days present", num: true }, { label: "Late", num: true }, { label: "Absent", num: true }, { label: "Leave days", num: true, hide: "md" }, { label: "Avg clock-in", num: true, hide: "md" }]}
        rows={rows.map((r) => ({
          key: String(r.p._id), href: `/people/${r.p._id}`,
          cells: [<Who key="w" name={r.p.name} sub={r.p.location} size={30} />, r.present, r.late ? <b key="l" className="text-gold-800">{r.late}</b> : 0, r.absent ? <b key="a" className="text-coral">{r.absent}</b> : 0, r.leave, r.avg ? hm(r.avg) : "—"],
          phone: { title: r.p.name, sub: `${r.present} present · ${r.late} late · ${r.absent} absent`, right: <span className="text-[13px] tabular-nums text-muted">{r.avg ? hm(r.avg) : "—"}</span> },
        }))}
        empty="No one to show."
      />
      <Card id="day" pad={false} title={`Clock-ins on ${new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}`} sub="How each person clocked in, with kiosk photos when the photo check is on" action={<div className="flex gap-1.5"><Link href={dayHref(prevDay)} className="btn bs h-8! px-3! text-[13px]!">Previous day</Link>{day < lagosDay(now) ? <Link href={dayHref(nextDay)} className="btn bs h-8! px-3! text-[13px]!">Next day</Link> : null}</div>}>
        <Table
          caption="Clock-ins for one day"
          cols={[{ label: "Person" }, { label: "In", num: true }, { label: "How" }, { label: "Out", num: true }, { label: "Photos", hide: "md" }]}
          rows={dayRows.map(({ a, p }) => ({
            key: String(a._id),
            cells: [<Who key="w" name={p?.name ?? "Staff"} sub={p?.location} size={30} />, <span key="i" className={a.late ? "font-semibold text-gold-800" : ""}>{tm(a.clockIn)}{a.late ? " · late" : ""}</span>, how(a, a.geoIn), a.clockOut ? tm(a.clockOut) : "—", <div key="ph" className="flex items-center gap-1.5">{photo(a, "in")}{photo(a, "out")}</div>],
            phone: { title: p?.name ?? "Staff", sub: `In ${tm(a.clockIn)}${a.late ? " (late)" : ""}${a.clockOut ? ` · out ${tm(a.clockOut)}` : ""}`, right: <div className="flex gap-1.5">{photo(a, "in")}</div>, meta: how(a, a.geoIn) },
          }))}
          empty="No one clocked in on this day."
        />
      </Card>
      {["owner", "hr"].includes(ctx.role) ? (
        <Card title="Clock-in tablets" sub="Shared tablets where site staff clock in with a PIN" action={<Link href="/kiosk/setup">Set up a kiosk on this device</Link>}>
          {ctx.company.kiosks?.length ? <ul className="list">{ctx.company.kiosks.map((k) => <li key={k.tokenHash} className="justify-between"><span><b className="block text-[14px]">{k.location || "All locations"}</b><span className="text-[12.5px] text-muted">Set up by {k.by}{k.at ? ` on ${new Date(k.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}</span></span><form action={stopKiosk}><input type="hidden" name="hash" value={k.tokenHash ?? ""} /><ConfirmSubmit message="Remove this tablet? It will stop clocking people in straight away.">Remove</ConfirmSubmit></form></li>)}</ul> : <p className="text-[14px] text-muted">No tablets yet. Open this page on the tablet, sign in as HR and choose “Set up a kiosk on this device”.</p>}
        </Card>
      ) : null}
    </>
  );
}
