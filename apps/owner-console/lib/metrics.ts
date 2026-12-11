import "server-only";
import { Invoice } from "@workforce/db";
import { type ClientRow } from "./data";

/** Month key like 2026-11 for a date, in Lagos time. */
export const monthKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }).slice(0, 7);
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthLabel = (key: string, style: "short" | "long" = "short") => (style === "long" ? LONG : SHORT)[Number(key.slice(5, 7)) - 1] ?? key;
export function lastMonths(n: number, now = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 15))));
  return out;
}

/** Recurring revenue right now: each paying client's monthly fee (trials and suspended companies don't count). */
export const liveMrr = (rows: ClientRow[]) => rows.filter((r) => r.status !== "trial" && r.status !== "suspended").reduce((s, r) => s + r.monthly, 0);

/**
 * Monthly recurring revenue for the last `n` months, before VAT. Past months add up what was invoiced for that month;
 * the current month is today's recurring revenue.
 */
export async function mrrHistory(rows: ClientRow[], n = 6) {
  const months = lastMonths(n);
  const sums = await Invoice.aggregate<{ _id: string; amount: number }>([
    { $match: { period: { $in: months.slice(0, -1) }, void: { $ne: true } } },
    { $group: { _id: "$period", amount: { $sum: "$amount" } } },
  ]);
  const by = new Map(sums.map((s) => [s._id, s.amount]));
  return months.map((m, i) => ({ key: m, label: monthLabel(m), value: i === months.length - 1 ? liveMrr(rows) : by.get(m) ?? 0 }));
}
