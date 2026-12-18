// apps/hr/lib/clock.ts
import "server-only";
import type { Types } from "mongoose";
import { Attendance, AttendancePhoto, rulesOf, syncTimesheet, type CompanyRules } from "@workforce/db";
import { lagosDay } from "./data";

/** Minutes after midnight, Lagos time. */
export const lagosMinutes = (d: Date) => { const [h, m] = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Lagos" }).split(":").map(Number); return h! * 60 + m!; };
const start = (workStarts?: string | null) => { const [h, m] = (workStarts || "08:00").split(":").map(Number); return (h || 8) * 60 + (m || 0); };

/** Update the week's timesheet from the clock. A failure here must never stop someone clocking in or out: the nightly run catches up. */
async function refreshTimesheet(companyId: Types.ObjectId, employeeId: Types.ObjectId, date: string) {
  try { await syncTimesheet(companyId, employeeId, date); } catch (e) { console.error("timesheet sync failed", e); }
}

type ClockCompany = { _id: Types.ObjectId; workStarts?: string | null; rules?: Partial<CompanyRules> | null };
export type Geo = { lat: number; lng: number; accuracy: number; distance?: number; branch?: string };
/** Kiosk photo check: the photo (a small JPEG), or null when the camera failed. Leave out when the check is off. */
type Extra = { geo?: Geo | null; photo?: Buffer | null };

/** Save the kiosk photo; it is deleted automatically after the company's set number of days. */
async function savePhoto(companyId: Types.ObjectId, employeeId: Types.ObjectId, date: string, kind: "in" | "out", jpeg: Buffer, days: number, now: Date) {
  await AttendancePhoto.updateOne(
    { companyId, employeeId, date, kind },
    { $set: { at: now, jpeg, expiresAt: new Date(now.getTime() + days * 864e5) } },
    { upsert: true },
  );
}

/**
 * Clock someone in, or out if they are already in today. Late means more than the company's "late after" minutes
 * (15 by default) after work starts. Phone clock-ins keep where the phone was; kiosk clock-ins keep the photo, if the check is on.
 */
export async function clock(company: ClockCompany, employeeId: Types.ObjectId, method: "kiosk" | "app", extra: Extra = {}) {
  const companyId = company._id;
  const rules = rulesOf(company);
  const now = new Date(), date = lagosDay(now);
  const photoWanted = method === "kiosk" && rules.kioskPhoto && extra.photo !== undefined;
  const geo = extra.geo ? { lat: extra.geo.lat, lng: extra.geo.lng, accuracy: Math.round(extra.geo.accuracy), distance: extra.geo.distance, branch: extra.geo.branch } : undefined;
  const today = await Attendance.findOne({ companyId, employeeId, date });
  if (!today?.clockIn) {
    const diff = lagosMinutes(now) - start(company.workStarts);
    const late = diff > rules.lateAfterMinutes;
    if (photoWanted && extra.photo) await savePhoto(companyId, employeeId, date, "in", extra.photo, rules.photoDays, now);
    await Attendance.updateOne({ companyId, employeeId, date }, { $set: {
      clockIn: now, method: geo ? "location" : method, late,
      ...(geo ? { geoIn: geo } : {}), ...(photoWanted ? { photoIn: extra.photo ? "taken" : "missing" } : {}),
    } }, { upsert: true });
    await refreshTimesheet(companyId, employeeId, date);
    return { kind: "in" as const, at: now, diff, late };
  }
  if (!today.clockOut) {
    if (photoWanted && extra.photo) await savePhoto(companyId, employeeId, date, "out", extra.photo, rules.photoDays, now);
    today.clockOut = now;
    if (geo) today.geoOut = geo;
    if (photoWanted) today.photoOut = extra.photo ? "taken" : "missing";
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

/** A kiosk photo sent from the tablet: a JPEG data URL, at most 60 KB. Anything else counts as "no photo". */
export function photoFrom(dataUrl: string): Buffer | null {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!m) return null;
  const buf = Buffer.from(m[1]!, "base64");
  return buf.length > 200 && buf.length <= 60_000 && buf[0] === 0xff && buf[1] === 0xd8 ? buf : null;
}
