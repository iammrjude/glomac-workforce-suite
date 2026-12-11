import "server-only";
import { connect, User } from "@workforce/db";
import { verifySession } from "@workforce/db/auth";
import { cookies } from "next/headers";
import { AREAS, COOKIE, type Area, type ConsoleRole } from "./session";

/** For route handlers (CSV downloads): the signed-in Glomac team member, if their role may open this area. */
export async function apiUser(area: Area) {
  const s = await verifySession((await cookies()).get(COOKIE)?.value);
  if (!s || s.role !== "glomac_admin") return null;
  await connect();
  const u = await User.findById(s.uid).select("name role consoleRole status").lean();
  if (!u || u.role !== "glomac_admin" || u.status === "disabled") return null;
  return (AREAS[area] as readonly string[]).includes((u.consoleRole ?? "owner") as ConsoleRole) ? u : null;
}

const cell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  // Stop spreadsheet apps treating text from client sign-ups as a formula.
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** A CSV download that opens in Excel. */
export function csv(name: string, head: string[], rows: unknown[][]) {
  const body = "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
export const forbidden = () => new Response("Sign in to the owner console first.", { status: 403 });
