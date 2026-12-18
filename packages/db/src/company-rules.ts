// packages/db/src/company-rules.ts

/**
 * Company rules the Company Owner or HR Officer can change in HR workspace → Settings → Company.
 * Everything that uses late, overtime, payday, kiosk photos or branch locations reads them through here,
 * so the defaults live in one place.
 */
export const RULE_DEFAULTS = { lateAfterMinutes: 15, overtimeAfterHours: 40, overtimeRate: 1.5, payday: 28, kioskPhoto: false, photoDays: 30 };
export const RULE_LIMITS = { lateAfterMinutes: [0, 120], overtimeAfterHours: [20, 80], overtimeRate: [1, 3], payday: [0, 28], photoDays: [7, 90] } as const;
export type CompanyRules = typeof RULE_DEFAULTS;

type RulesLike = { [K in keyof CompanyRules]?: CompanyRules[K] | null } | null | undefined;

/** The company's rules, with defaults for anything not set. */
export function rulesOf(company: { rules?: RulesLike } | null | undefined): CompanyRules {
  const r = company?.rules ?? {};
  const pick = <K extends keyof CompanyRules>(k: K): CompanyRules[K] => (r[k] ?? RULE_DEFAULTS[k]) as CompanyRules[K];
  return { lateAfterMinutes: pick("lateAfterMinutes"), overtimeAfterHours: pick("overtimeAfterHours"), overtimeRate: pick("overtimeRate"), payday: pick("payday"), kioskPhoto: !!pick("kioskPhoto"), photoDays: pick("photoDays") };
}

/** Keep a number inside its allowed range (used when saving the settings). */
export function clampRule(key: keyof typeof RULE_LIMITS, value: number): number {
  const [lo, hi] = RULE_LIMITS[key];
  if (!Number.isFinite(value)) return RULE_DEFAULTS[key] as number;
  return Math.min(hi, Math.max(lo, value));
}

/** Payday in a given month (UTC midnight). payday 0 means the last working day (Monday to Friday). */
export function paydayIn(year: number, month0: number, payday: number): Date {
  if (payday >= 1) return new Date(Date.UTC(year, month0, Math.min(28, payday)));
  const d = new Date(Date.UTC(year, month0 + 1, 0));
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return d;
}

/** The next payday from now: this month's, or next month's if it has passed. */
export function nextPayday(payday: number, now = new Date()): Date {
  const d = paydayIn(now.getUTCFullYear(), now.getUTCMonth(), payday);
  if (d.getTime() < now.getTime() - 864e5) return paydayIn(now.getUTCFullYear(), now.getUTCMonth() + 1, payday);
  return d;
}

export const paydayText = (payday: number) => (payday >= 1 ? `the ${payday}${payday % 10 === 1 && payday !== 11 ? "st" : payday % 10 === 2 && payday !== 12 ? "nd" : payday % 10 === 3 && payday !== 13 ? "rd" : "th"} of each month` : "the last working day of each month");

/* ───────────── Location check for phone clock-in ───────────── */

export const LOCATION = { defaultRadius: 200, minRadius: 50, maxRadius: 2000, worstAccuracy: 300 };

/** Distance in metres between two points (haversine). */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000, rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

type Branch = { name?: string | null; lat?: number | null; lng?: number | null; radius?: number | null };
export type LocationResult =
  | { ok: true; checked: false }
  | { ok: true; checked: true; branch: string; distance: number }
  | { ok: false; reason: "no_location" | "inaccurate" | "too_far"; message: string; branch?: string; distance?: number };

const km = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

/**
 * Phone clock-in: is the person close enough to a branch?
 * - Branches without a location set: no check at all (the company hasn't switched it on).
 * - "Can clock in from anywhere" people: no check.
 * - Otherwise the phone's location is needed, must be accurate to 300 m or better, and within a branch's allowed distance.
 */
export function checkLocation(branches: Branch[], opts: { anywhere?: boolean | null; home?: string | null; pos?: { lat: number; lng: number; accuracy: number } | null }): LocationResult {
  const set = branches.filter((b): b is Branch & { lat: number; lng: number } => typeof b.lat === "number" && typeof b.lng === "number" && Number.isFinite(b.lat) && Number.isFinite(b.lng));
  if (!set.length || opts.anywhere) return { ok: true, checked: false };
  const pos = opts.pos;
  if (!pos || !Number.isFinite(pos.lat) || !Number.isFinite(pos.lng)) return { ok: false, reason: "no_location", message: "Turn on location for this site, then try again. Your company checks that you’re at work when you clock in on your phone." };
  if (!(pos.accuracy <= LOCATION.worstAccuracy)) return { ok: false, reason: "inaccurate", message: "Your location isn’t clear enough. Step near a window or outside, then try again." };
  const ranked = set.map((b) => ({ b, d: distanceM(pos, b) })).sort((x, y) => x.d - y.d);
  const inside = ranked.find(({ b, d }) => d <= (b.radius || LOCATION.defaultRadius));
  if (inside) return { ok: true, checked: true, branch: inside.b.name ?? "Office", distance: Math.round(inside.d) };
  const near = ranked.find(({ b }) => b.name && b.name === opts.home) ?? ranked[0]!;
  return { ok: false, reason: "too_far", branch: near.b.name ?? "the office", distance: Math.round(near.d), message: `You’re ${km(near.d)} from ${near.b.name ?? "the office"}. Clock in when you get to work, or ask HR.` };
}

/* ───────────── School and NYSC supervisor links ───────────── */

/** Days a supervisor link keeps working after the programme ends. */
export const SUPERVISOR_DAYS_AFTER = 30;

/**
 * Whether a supervisor's secure link still works: until validUntil if HR sent a fresh link, otherwise until
 * 30 days after the programme's end date. With no end date set yet, it works.
 */
export function supervisorLinkLive(o: { validUntil?: Date | null; endDate?: Date | null }, now = new Date()): boolean {
  if (o.validUntil) return new Date(o.validUntil).getTime() >= now.getTime();
  if (!o.endDate) return true;
  return new Date(o.endDate).getTime() + SUPERVISOR_DAYS_AFTER * 864e5 >= now.getTime();
}
