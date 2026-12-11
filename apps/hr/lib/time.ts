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

export const dshort = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }) : "—");
export const dlong = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" }) : "—");
export const tshort = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Africa/Lagos" }) : "—");
export const period = (p: string) => { const [y, m] = p.split("-").map(Number); return new Date(Date.UTC(y!, m! - 1, 15)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }); };
export const cap = (s: string | null | undefined) => (s ? s[0]!.toUpperCase() + s.slice(1).replace(/_/g, " ") : "");

/** An invoice's period for display: "December 2026" for 2026-12, or the old "monthly" / "yearly" labels as they are. */
export const invoicePeriod = (p: string | null | undefined) => (p && /^\d{4}-\d{2}$/.test(p) ? period(p) : p ?? "");
