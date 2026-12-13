// packages/email/src/schedule.ts
/** When a scheduled report is next emailed. Reports go out at 6 am Lagos time (05:00 UTC). */

export const REPORT_HOUR_UTC = 5;
export type Frequency = "none" | "weekly" | "monthly";
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The next run strictly after `after`. weekly: day 0 (Sunday) … 6; monthly: day 1–28. */
export function nextReportRun(frequency: Frequency, day: number, after: Date): Date | undefined {
  if (frequency === "weekly") {
    const d = Math.min(6, Math.max(0, Math.floor(day)));
    const t = new Date(Date.UTC(after.getUTCFullYear(), after.getUTCMonth(), after.getUTCDate(), REPORT_HOUR_UTC));
    while (t <= after || t.getUTCDay() !== d) t.setUTCDate(t.getUTCDate() + 1);
    return t;
  }
  if (frequency === "monthly") {
    const d = Math.min(28, Math.max(1, Math.floor(day)));
    let t = new Date(Date.UTC(after.getUTCFullYear(), after.getUTCMonth(), d, REPORT_HOUR_UTC));
    if (t <= after) t = new Date(Date.UTC(after.getUTCFullYear(), after.getUTCMonth() + 1, d, REPORT_HOUR_UTC));
    return t;
  }
  return undefined;
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

/** "Emailed every Monday" / "Emailed monthly on the 1st" / "" */
export function describeSchedule(frequency?: string | null, day?: number | null): string {
  if (frequency === "weekly") return `Emailed every ${WEEKDAYS[Math.min(6, Math.max(0, day ?? 1))]}`;
  if (frequency === "monthly") return `Emailed monthly on the ${ordinal(Math.min(28, Math.max(1, day ?? 1)))}`;
  return "";
}
