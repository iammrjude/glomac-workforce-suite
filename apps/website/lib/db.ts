import "server-only";
import { connection } from "next/server";
import { connect } from "@workforce/db";

/** Connect to MongoDB once per server process before running a query. */
export async function db() {
  await connect();
}

/**
 * For pages: tells Next.js this part needs live data, so it is rendered when someone visits
 * rather than ahead of time (the database driver uses the clock, which can't be pre-built).
 */
export async function pageDb() {
  await connection();
  await connect();
}

export function str(fd: FormData, key: string, max = 500) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A date as "Tue 8 Dec · 10:00" in Lagos time. */
export function slotLabel(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.weekday} ${p.day} ${p.month} · ${p.hour}:${p.minute}`;
}
