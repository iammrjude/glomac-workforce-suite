// packages/db/src/timesheets.ts
import type { Types } from "mongoose";
import { Attendance, Timesheet } from "./models.ts";

/** Timesheets are built from clock-ins: hours per day are clock-out minus clock-in. */

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const OVERTIME_AFTER = 40;

/** Today's date in Lagos as YYYY-MM-DD. */
export const lagosToday = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(d);

/** A YYYY-MM-DD day moved by n days. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The Monday (YYYY-MM-DD) of the week that holds a day. */
export function weekStartOf(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  return addDays(day, -((d.getUTCDay() + 6) % 7));
}

/** Hours between clock-in and clock-out, rounded to the nearest 15 minutes. */
export function dayHours(clockIn: Date, clockOut: Date): number {
  const h = (+clockOut - +clockIn) / 36e5;
  return h > 0 ? Math.round(h * 4) / 4 : 0;
}

/** Overtime hours in a week. `after` is the company's rule (Settings → Company), 40 hours by default. */
export const overtime = (totalHours: number, after = OVERTIME_AFTER) => Math.max(0, totalHours - after);

export type ClockRow = { date: string; clockIn?: Date | null; clockOut?: Date | null };
export type WeekEntry = { day: string; hours: number; note: string; noClockOut: boolean };

/**
 * One week's timesheet from that week's clock-ins.
 * A past day with a clock-in but no clock-out is flagged "No clock-out" with 0 hours until a manager fixes it.
 * Today, still clocked in, shows "Clocked in". The week waits for approval once it is over.
 */
export function buildWeek(rows: ClockRow[], weekStart: string, today: string) {
  const entries: WeekEntry[] = [];
  WEEK_DAYS.forEach((day, i) => {
    const date = addDays(weekStart, i);
    const r = rows.find((x) => x.date === date);
    if (!r?.clockIn) return;
    if (r.clockOut) entries.push({ day, hours: dayHours(r.clockIn, r.clockOut), note: "", noClockOut: false });
    else if (date < today) entries.push({ day, hours: 0, note: "No clock-out", noClockOut: true });
    else entries.push({ day, hours: 0, note: "Clocked in", noClockOut: false });
  });
  const totalHours = Math.round(entries.reduce((s, e) => s + e.hours, 0) * 4) / 4;
  const status = addDays(weekStart, 7) <= today ? ("submitted" as const) : ("draft" as const);
  return { entries, totalHours, status };
}

/** Rebuild one person's timesheet for the week holding `day`. Approved timesheets are never changed. */
export async function syncTimesheet(companyId: Types.ObjectId, employeeId: Types.ObjectId, day: string, today = lagosToday()) {
  const weekStart = weekStartOf(day);
  const existing = await Timesheet.findOne({ companyId, employeeId, weekStart }).lean();
  if (existing?.status === "approved") return existing;
  const rows = await Attendance.find({ companyId, employeeId, date: { $gte: weekStart, $lte: addDays(weekStart, 6) } }).select("date clockIn clockOut").lean();
  if (!existing && !rows.some((r) => r.clockIn)) return null;
  const week = buildWeek(rows, weekStart, today);
  /* Keep any project already linked to a day. */
  const entries = week.entries.map((e) => ({ ...e, projectId: existing?.entries?.find((x) => x.day === e.day)?.projectId }));
  return Timesheet.findOneAndUpdate(
    { companyId, employeeId, weekStart },
    { $set: { entries, totalHours: week.totalHours, status: week.status } },
    { upsert: true, returnDocument: "after" },
  ).lean();
}

/** Nightly: rebuild the last two weeks for everyone who clocked in, so finished weeks move to "Waiting". */
export async function syncAllTimesheets(now = new Date()) {
  const today = lagosToday(now);
  const from = weekStartOf(addDays(today, -7));
  const groups = await Attendance.aggregate<{ _id: { c: Types.ObjectId; e: Types.ObjectId; w: string } }>([
    { $match: { date: { $gte: from }, clockIn: { $ne: null } } },
    { $group: { _id: { c: "$companyId", e: "$employeeId", w: { $cond: [{ $gte: ["$date", weekStartOf(today)] }, weekStartOf(today), from] } } } },
  ]);
  let synced = 0, failed = 0;
  for (const g of groups) {
    try { await syncTimesheet(g._id.c, g._id.e, g._id.w, today); synced++; } catch { failed++; }
  }
  return { synced, failed };
}
