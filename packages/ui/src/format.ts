export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
export function formatNaira(n: number | null | undefined): string {
  return naira.format(Math.round(n ?? 0)).replace("NGN", "₦").replace(/\s/g, "");
}

export function formatNumber(n: number | null | undefined, digits = 0): string {
  return new Intl.NumberFormat("en-NG", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n ?? 0);
}

type DateLike = Date | string | number | null | undefined;
const toDate = (d: DateLike) => (d == null || d === "" ? null : new Date(d));

export function formatDate(d: DateLike, style: "short" | "long" | "day" = "short"): string {
  const v = toDate(d);
  if (!v || Number.isNaN(v.getTime())) return "—";
  if (style === "long") return v.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
  if (style === "day") return v.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" });
  return v.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
}

export function formatTime(d: DateLike): string {
  const v = toDate(d);
  if (!v || Number.isNaN(v.getTime())) return "—";
  return v.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos" });
}

export function formatPeriod(period: string): string {
  const [y, m] = period.split("-").map(Number);
  if (!y || !m) return period;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function initials(name: string): string {
  return name.split(/\s+/).filter((w) => w && !w.endsWith(".")).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

const AVATAR_COLOURS = ["#1F7A70", "#23365E", "#7A5A0B", "#5B3E8C", "#2D6A3E", "#A23F22", "#4A5468", "#0E6E8C"];
export function avatarColour(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_COLOURS[h % AVATAR_COLOURS.length]!;
}

export function titleCase(s: string): string {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function sentence(s: string): string {
  const t = s.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
