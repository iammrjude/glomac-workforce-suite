// apps/hr/app/(app)/me/clock/page.tsx
import type { Metadata } from "next";
import { Clock, LogIn, LogOut, MapPin } from "lucide-react";
import { Attendance, rulesOf } from "@workforce/db";
import { Card, cn, Empty, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { LocationSubmit } from "@/components/clock-capture";
import { hm, lagosMinutes, week } from "@/lib/clock";
import { lagosDay } from "@/lib/data";
import { getCtx } from "@/lib/session";
import { tshort } from "@/lib/time";
import { clockMe } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Clock in" };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Clock in and out from your phone or computer. */
export default async function ClockPage() {
  const ctx = await getCtx();
  const e = ctx.employee;
  if (!e) return <><PageHead title="Clock in" /><Empty icon={Clock} title="No staff record" text="Ask HR to link your account to your staff record." /></>;
  const [today, w] = await Promise.all([Attendance.findOne({ companyId: ctx.company._id, employeeId: e._id, date: lagosDay() }).lean(), week(ctx.company._id, e._id)]);
  const now = new Date();
  const [sh, sm] = (ctx.company.workStarts || "08:00").split(":").map(Number);
  const late = lagosMinutes(now) - ((sh ?? 8) * 60 + (sm ?? 0)) > rulesOf(ctx.company).lateAfterMinutes;
  /* Location check: on when the company has set branch locations and this person can't clock in from anywhere. */
  const checkHere = (ctx.company.branchGeo ?? []).some((b) => typeof b.lat === "number" && typeof b.lng === "number") && !e.clockAnywhere;
  const state = !today?.clockIn ? "in" : !today.clockOut ? "out" : "done";
  const so = today?.clockIn ? Math.round(((today.clockOut ? +today.clockOut : +now) - +today.clockIn) / 6e4) : 0;
  const byDay = new Map(w.rows.map((r) => [r.date, r]));
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <PageHead title={state === "in" ? "Clock in" : state === "out" ? "Clock out" : "Done for today"} sub={`${e.location || "Your workplace"} · work starts ${ctx.company.workStarts || "08:00"}`} />
      <Card>
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <span className={cn("grid size-20 place-items-center rounded-full", state === "done" ? "bg-[#eef0f3] text-muted" : "bg-teal-50 text-teal")}><Clock size={36} aria-hidden /></span>
          <div><p className="text-[13px] text-muted">Time now (Lagos)</p><p className="font-display text-[34px] font-extrabold tabular-nums">{tshort(now)}</p></div>
          {state === "in" ? <p className={cn("rounded-full px-3 py-1 text-[13px] font-semibold", late ? "bg-coral-50 text-coral" : "bg-teal-50 text-teal")}>{late ? "Late" : "On time"}</p> : null}
          {today?.clockIn ? <p className="text-[14px] text-[#3a4456]">Clocked in at <b>{tshort(today.clockIn)}</b>{today.clockOut ? <> · out at <b>{tshort(today.clockOut)}</b></> : null} · {hm(so)}{today.clockOut ? "" : " so far"}</p> : null}
          {state !== "done" ? (
            <form action={clockMe} className="flex w-full flex-col gap-2">{checkHere
              ? <LocationSubmit className="h-14 w-full text-[16px]">{state === "in" ? "Clock in now" : "Clock out now"}</LocationSubmit>
              : <Submit className="h-14 w-full text-[16px]" variant={state === "out" ? "s" : "p"} icon={state === "in" ? <LogIn size={18} aria-hidden /> : <LogOut size={18} aria-hidden />} pending="Saving…">{state === "in" ? "Clock in now" : "Clock out now"}</Submit>}</form>
          ) : <p className="text-[14px] text-muted">You’ve clocked in and out today. See you tomorrow.</p>}
          <p className="flex items-center gap-1.5 text-[12.5px] text-muted"><MapPin size={14} aria-hidden />{checkHere ? "Your phone shares its location when you clock in, to check you’re at work. Only HR and your manager see it." : "Your location isn’t recorded. Site staff can also clock in on the kiosk tablet."}</p>
        </div>
      </Card>
      <Card title="This week" sub={`${w.days} day${w.days === 1 ? "" : "s"} · ${w.hours} h`}>
        <ol className="grid grid-cols-6 gap-2 text-center">
          {DAYS.map((d, i) => {
            const date = lagosDay(new Date(+w.monday + i * 864e5));
            const r = byDay.get(date);
            return <li key={d} className={cn("rounded-[10px] px-1 py-2.5", r?.clockIn ? "bg-teal-50" : "bg-surface")}><span className="block text-[12px] text-muted">{d}</span><b className={cn("text-[13px]", r?.clockIn ? (r.late ? "text-coral" : "text-teal") : "text-[#9aa3b2]")}>{r?.clockIn ? (r.late ? "Late" : "In") : "—"}</b></li>;
          })}
        </ol>
      </Card>
    </div>
  );
}
