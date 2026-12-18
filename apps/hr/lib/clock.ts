// apps/hr/lib/clock.ts
import "server-only";
import type { Types } from "mongoose";
import { Attendance, syncTimesheet } from "@workforce/db";
import { lagosDay } from "./data";

/** Minutes after midnight, Lagos time. */
export const lagosMinutes = (d: Date) => { const [h, m] = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Lagos" }).split(":").map(Number); return h! * 60 + m!; };
const start = (workStarts?: string | null) => { const [h, m] = (workStarts || "08:00").split(":").map(Number); return (h || 8) * 60 + (m || 0); };

/** Update the week's timesheet from the clock. A failure here must never stop someone clocking in or out: the nightly run catches up. */
async function refreshTimesheet(companyId: Types.ObjectId, employeeId: Types.ObjectId, date: string) {
  try { await syncTimesheet(companyId, employeeId, date); } catch (e) { console.error("timesheet sync failed", e); }
}

/** Clock someone in, or out if they are already in today. Late means more than 15 minutes after work starts. */
export async function clock(companyId: Types.ObjectId, employeeId: Types.ObjectId, method: "kiosk" | "app", workStarts?: string | null) {
  const now = new Date(), date = lagosDay(now);
  const today = await Attendance.findOne({ companyId, employeeId, date });
  if (!today?.clockIn) {
    const diff = lagosMinutes(now) - start(workStarts);
    await Attendance.updateOne({ companyId, employeeId, date }, { $set: { clockIn: now, method, late: diff > 15 } }, { upsert: true });
    await refreshTimesheet(companyId, employeeId, date);
    return { kind: "in" as const, at: now, diff };
  }
  if (!today.clockOut) {
    today.clockOut = now;
    await today.save();
    await refreshTimesheet(companyId, employeeId, date);
    return { kind: "out" as const, at: now, minutes: Math.round((+now - +today.clockIn) / 6e4) };
  }
  return { kind: "done" as const, at: today.clockOut };
}

/** This week's attendance (Monday to today) and hours. */
export async function week(companyId: Types.ObjectId, employeeId: Types.ObjectId) {
  const d = new Date(); const day = (d.getUTCDay() + 6) % 7; const mon = new Date(d.getTime() - day * 864e5);
  const rows = await Attendance.find({ companyId, employeeId, date: { $gte: lagosDay(mon) } }).lean();
  const hours = rows.reduce((s, r) => s + (r.clockIn ? ((r.clockOut ? +r.clockOut : Date.now()) - +r.clockIn) / 36e5 : 0), 0);
  return { days: rows.filter((r) => r.clockIn).length, hours: Math.round(hours), rows, monday: mon };
}

export const hm = (mins: number) => `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, "0")} min`;
