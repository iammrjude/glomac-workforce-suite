// apps/hr/app/(app)/leave/calendar/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, TriangleAlert, Users } from "lucide-react";
import { Employee, LeaveRequest } from "@workforce/db";
import { Avatar, cn, Kpi, KpiGrid, LinkBtn, PageHead } from "@/components/ui";
import { sp } from "@/lib/data";
import { publicHolidays } from "@/lib/holidays";
import { getCtx, isStaffLike } from "@/lib/session";
import { cap, range } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Team leave calendar" };

const COLOR: Record<string, string> = { annual: "bg-[#2a9d8f] text-white", sick: "bg-[#c2502f] text-white", study: "bg-[#3d5a80] text-white", casual: "bg-[#e9b949] text-navy", exam: "bg-[#e9b949] text-navy", maternity: "bg-[#7b5ea7] text-white", unpaid: "bg-[#8a96ad] text-white" };
const dot = (t: string) => COLOR[t] ?? "bg-[#3d5a80] text-white";

/** G2: who is away, month by month. */
export default async function TeamCalendarPage({ searchParams }: PageProps<"/leave/calendar">) {
  const ctx = await getCtx();
  const m = sp((await searchParams).m);
  const now = new Date();
  const [y, mo] = /^\d{4}-\d{2}$/.test(m) ? m.split("-").map(Number) as [number, number] : [now.getUTCFullYear(), now.getUTCMonth() + 1];
  const first = new Date(Date.UTC(y, mo - 1, 1)), last = new Date(Date.UTC(y, mo, 0));
  const days = last.getUTCDate();
  const key = (yy: number, mm: number) => `${yy}-${String(mm).padStart(2, "0")}`;
  const prev = mo === 1 ? key(y - 1, 12) : key(y, mo - 1), next = mo === 12 ? key(y + 1, 1) : key(y, mo + 1);
  const cid = ctx.company._id;
  const me = ctx.employee;
  const scope: Record<string, unknown> = { companyId: cid, status: { $ne: "exited" } };
  let title = "Everyone";
  if (ctx.role === "manager" && me) { scope.$or = [{ managerId: me._id }, { mentorId: me._id }, { _id: me._id }]; title = `${me.department || "Your"} team`; }
  else if ((isStaffLike(ctx.role)) && me) { scope.department = me.department; title = me.department || "Your team"; }
  const people = await Employee.find(scope).select("name jobTitle department").sort({ name: 1 }).lean();
  const leave = await LeaveRequest.find({ companyId: cid, employeeId: { $in: people.map((p) => p._id) }, status: { $in: ["approved", "pending"] }, start: { $lte: last }, end: { $gte: first } }).lean();
  const hols = publicHolidays(y).filter((h) => h.date.getUTCMonth() === mo - 1);
  const by = new Map<string, typeof leave>();
  for (const l of leave) by.set(String(l.employeeId), [...(by.get(String(l.employeeId)) ?? []), l]);
  const on = (l: (typeof leave)[number], d: number) => { const t = Date.UTC(y, mo - 1, d); const s = new Date(l.start), e = new Date(l.end); return t >= Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()) && t <= Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), e.getUTCDate()); };
  const todayN = now.getUTCFullYear() === y && now.getUTCMonth() === mo - 1 ? now.getUTCDate() : 0;
  const daysOff = leave.filter((l) => l.status === "approved").reduce((a, l) => a + Array.from({ length: days }, (_, i) => i + 1).filter((d) => on(l, d) && new Date(Date.UTC(y, mo - 1, d)).getUTCDay() % 6 !== 0).length, 0);
  const awayToday = todayN ? leave.filter((l) => l.status === "approved" && on(l, todayN)) : [];
  let busiest = { start: 1, n: 0 };
  for (let d = 1; d <= days; d++) { const n = new Set(leave.filter((l) => l.status === "approved" && [0, 1, 2, 3, 4].some((k) => d + k <= days && on(l, d + k))).map((l) => String(l.employeeId))).size; if (n > busiest.n) busiest = { start: d, n }; }
  const monthName = first.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const types = [...new Set(leave.map((l) => l.type))];
  const dayLabel = (d: number) => new Date(Date.UTC(y, mo - 1, d)).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }).slice(0, 2);

  return (
    <>
      <PageHead
        title="Team leave calendar"
        sub={`${title} · ${monthName}`}
        actions={<>
          <div className="flex items-center gap-1"><Link href={`/leave/calendar?m=${prev}`} aria-label="Previous month" className="btn bs px-2.5!"><ChevronLeft size={16} aria-hidden /></Link><span className="min-w-36 text-center text-[14px] font-semibold">{monthName}</span><Link href={`/leave/calendar?m=${next}`} aria-label="Next month" className="btn bs px-2.5!"><ChevronRight size={16} aria-hidden /></Link></div>
          <LinkBtn href="/leave/calendar">Today</LinkBtn>
          {me ? <LinkBtn variant="p" href="/me/leave/new" icon={CalendarPlus}>Request leave</LinkBtn> : null}
        </>}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
        {(types.length ? types : ["annual", "sick"]).map((t) => <span key={t} className="flex items-center gap-1.5"><span className={cn("size-3 rounded-sm", dot(t).split(" ")[0])} />{cap(t)}</span>)}
        <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm border border-dashed border-[#8a96ad]" />Waiting for approval</span>
        <span className="ml-auto text-muted">{hols.length ? `Public holiday: ${hols.map((h) => `${h.name} (${h.date.getUTCDate()})`).join(", ")}` : "No public holidays this month"}</span>
      </div>
      <div className="tw hidden md:block">
        <table className="t text-[12px]!" style={{ minWidth: 220 + days * 30 }}>
          <thead>
            <tr><th className="sticky left-0 z-10 min-w-50 bg-[#f8f9fb]">Person</th>{Array.from({ length: days }, (_, i) => i + 1).map((d) => { const wk = new Date(Date.UTC(y, mo - 1, d)).getUTCDay() % 6 === 0; const hol = hols.some((h) => h.date.getUTCDate() === d); return <th key={d} className={cn("px-0! text-center normal-case! tracking-normal!", (wk || hol) && "bg-[#eef0f3]!", d === todayN && "bg-navy! text-white!")}><div className="text-[10px]">{dayLabel(d)}</div><div className="text-[12px] font-bold">{d}</div></th>; })}</tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={String(p._id)}>
                <td className="sticky left-0 z-10 bg-white"><span className="flex items-center gap-2"><Avatar name={p.name} size={26} /><span className="truncate font-semibold">{p.name}</span></span></td>
                {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
                  const l = (by.get(String(p._id)) ?? []).find((x) => on(x, d));
                  const wk = new Date(Date.UTC(y, mo - 1, d)).getUTCDay() % 6 === 0;
                  return <td key={d} className={cn("p-0.5!", wk && "bg-[#f8f9fb]")}>{l && !wk ? <span title={`${cap(l.type)} · ${range(l.start, l.end)}${l.status === "pending" ? " · waiting" : ""}`} className={cn("block h-6 rounded", l.status === "pending" ? "border border-dashed border-[#8a96ad] bg-white" : dot(l.type))} /> : null}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="card p-0! md:hidden">
        {leave.length ? leave.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()).map((l) => { const p = people.find((x) => String(x._id) === String(l.employeeId)); return <li key={String(l._id)} className="flex items-center gap-3 border-t border-[#eef0f3] px-4 py-3 first:border-t-0"><span className={cn("h-9 w-1.5 flex-none rounded", l.status === "pending" ? "bg-[#c3cad5]" : dot(l.type).split(" ")[0])} /><span className="min-w-0 flex-1"><b className="block truncate text-[14px]">{p?.name}</b><span className="text-[12.5px] text-muted">{cap(l.type)} · {range(l.start, l.end)}{l.status === "pending" ? " · waiting" : ""}</span></span></li>; }) : <li className="p-5 text-center text-[14px] text-muted">Nobody is away this month.</li>}
      </ul>
      <KpiGrid cols={3}>
        <Kpi icon={Users} label="Away today" value={awayToday.length} sub={awayToday.map((a) => people.find((p) => String(p._id) === String(a.employeeId))?.name).filter(Boolean).join(" · ") || "Everyone is in"} />
        <Kpi icon={CalendarDays} tone="navy" label="Days off this month" value={daysOff} sub={`Across ${new Set(leave.filter((l) => l.status === "approved").map((l) => String(l.employeeId))).size} people`} />
        <Kpi icon={TriangleAlert} tone="coral" label="Busiest week" value={busiest.n ? `${busiest.start} – ${Math.min(days, busiest.start + 4)} ${first.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}` : "—"} sub={busiest.n ? `${busiest.n} ${busiest.n === 1 ? "person" : "people"} away at once` : "No overlaps"} />
      </KpiGrid>
    </>
  );
}
