/** "2 h ago", "3 d ago": short relative times used in lists. */
export function ago(d: Date | string | null | undefined, now = new Date()): string {
  if (!d) return "";
  const s = Math.max(0, (now.getTime() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });
}

/** "1 Dec" or "1–3 Dec" */
export function range(a: Date | string, b: Date | string): string {
  const x = new Date(a), y = new Date(b);
  const f = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-GB", { timeZone: "Africa/Lagos", ...o });
  if (x.toDateString() === y.toDateString()) return f(x, { day: "numeric", month: "short" });
  if (x.getMonth() === y.getMonth()) return `${f(x, { day: "numeric" })}–${f(y, { day: "numeric", month: "short" })}`;
  return `${f(x, { day: "numeric", month: "short" })} – ${f(y, { day: "numeric", month: "short" })}`;
}

const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "1 Nov" (three-letter months, as in the design) */
export function dshort(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const [, m, day] = new Date(d).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }).split("-");
  return `${Number(day)} ${SHORT[Number(m) - 1]}`;
}
/** "1 Nov 2026" */
export function dmed(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return `${dshort(d)} ${new Date(d).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }).slice(0, 4)}`;
}
export const dlong = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" }) : "—");
export const tshort = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Africa/Lagos" }) : "—");
export const period = (p: string) => { const [y, m] = p.split("-").map(Number); return new Date(Date.UTC(y!, m! - 1, 15)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }); };
export const cap = (s: string | null | undefined) => (s ? s[0]!.toUpperCase() + s.slice(1).replace(/_/g, " ") : "");

/** Activity times as in the design: "2 h ago", "Today, 9:02", "Yesterday", "19 Nov". */
export function when(d: Date | string | null | undefined, now = new Date()): string {
  if (!d) return "";
  const t = new Date(d);
  const s = (now.getTime() - t.getTime()) / 1000;
  const day = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 6 * 3600) return `${Math.floor(s / 3600)} h ago`;
  if (day(t) === day(now)) return `Today, ${t.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" })}`;
  if (day(t) === day(new Date(now.getTime() - 864e5))) return "Yesterday";
  return dshort(t);
}
