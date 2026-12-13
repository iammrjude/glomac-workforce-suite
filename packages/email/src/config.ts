// packages/email/src/config.ts
/**
 * Email settings, all read from the environment so the provider can change without code changes:
 * Gmail today, a company mailbox (e.g. notifications@theglomacgroup.com) or an email service later.
 * With no SMTP_HOST, emails are written to the server log instead of being sent.
 */
import type { Brand } from "./templates.ts";

export type SmtpConfig = { host: string; port: number; secure: boolean; user: string; pass: string };

export function smtpConfig(env: NodeJS.ProcessEnv = process.env): SmtpConfig | null {
  const host = (env.SMTP_HOST ?? "").trim();
  if (!host) return null;
  const port = Number(env.SMTP_PORT) || 587;
  return {
    host, port,
    // Port 465 uses TLS from the start; 587 upgrades with STARTTLS. Port 25 is blocked on Vercel.
    secure: env.SMTP_SECURE ? env.SMTP_SECURE === "true" : port === 465,
    user: (env.SMTP_USER ?? "").trim(),
    // Gmail shows App Passwords with spaces; they work without them.
    pass: (env.SMTP_PASS ?? "").replace(/\s+/g, ""),
  };
}

/** True when emails really go out (SMTP is set up). */
export const emailEnabled = (env: NodeJS.ProcessEnv = process.env) => smtpConfig(env) !== null;

/** The sending address, e.g. "Workforce Suite <notifications@theglomacgroup.com>". */
export function fromAddress(env: NodeJS.ProcessEnv = process.env): { name: string; address: string } {
  const raw = (env.EMAIL_FROM ?? "").trim();
  const m = raw.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1]!.trim() || "Workforce Suite", address: m[2]!.trim() };
  if (raw.includes("@")) return { name: "Workforce Suite", address: raw };
  return { name: "Workforce Suite", address: (env.SMTP_USER ?? "").trim() || "notifications@workforcesuite.local" };
}

/**
 * Who the email appears to come from. A company's emails show its name ("Adewale Foods via Workforce Suite"),
 * but always use our own sending address, so they aren't marked as spam. Replies go to the company's email.
 */
export function senderFor(b: Brand, platform: boolean, env: NodeJS.ProcessEnv = process.env) {
  const from = fromAddress(env);
  const name = platform ? from.name : `${b.name} via ${from.name}`;
  const ok = (e?: string | null) => !!e && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e);
  const replyTo = !platform && ok(b.email) ? b.email! : ok(env.EMAIL_REPLY_TO) ? env.EMAIL_REPLY_TO! : undefined;
  return { from: { name: name.replace(/["\r\n]/g, ""), address: from.address }, replyTo };
}

/** The "From" line shown in the HR app's email previews. */
export const fromLine = (b: Brand, env: NodeJS.ProcessEnv = process.env) => {
  const s = senderFor(b, false, env);
  return `${s.from.name} <${s.from.address}>${s.replyTo ? ` · replies go to ${s.replyTo}` : ""}`;
};

/** Most emails a day (Gmail allows about 500). Empty means no limit. */
export const dailyLimit = (env: NodeJS.ProcessEnv = process.env) => Math.max(0, Math.floor(Number(env.EMAIL_DAILY_LIMIT) || 0));
/** Most emails a minute (Microsoft 365 allows 30). Empty means no limit. */
export const perMinute = (env: NodeJS.ProcessEnv = process.env) => Math.max(0, Math.floor(Number(env.EMAIL_PER_MINUTE) || 0));

/** Public addresses of the three apps, for links in emails. */
export const urls = {
  hr: () => (process.env.NEXT_PUBLIC_HR_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  console: () => (process.env.NEXT_PUBLIC_CONSOLE_URL ?? "http://localhost:3001").replace(/\/+$/, ""),
  website: () => (process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002").replace(/\/+$/, ""),
};

/** The Workforce Suite brand, for account, billing and website emails. */
export const PLATFORM_BRAND: Brand = { name: "Workforce Suite", initials: "WS", colors: { primary: "#14213D", accent: "#1F7A70", highlight: "#E9B949" } };

/** A company's brand from its record. */
export function brandOf(c: { name: string; initials?: string | null; email?: string | null; phone?: string | null; colors?: Brand["colors"] }): Brand {
  return { name: c.name, initials: c.initials, email: c.email, phone: c.phone, colors: c.colors ? { primary: c.colors.primary, accent: c.colors.accent, highlight: c.colors.highlight } : null };
}

/** Lagos-time dates for emails. */
export const lagosDate = (d: Date | string | number, long = false) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: long ? "long" : "short", year: "numeric", timeZone: "Africa/Lagos" });
export const lagosDateTime = (d: Date | string | number) =>
  new Date(d).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos" });
export const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;
