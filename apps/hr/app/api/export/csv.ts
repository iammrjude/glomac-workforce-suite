import "server-only";
import { connect, Employee } from "@workforce/db";
import { getSession } from "@/lib/session";

const cell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  // Stop spreadsheet formulas sneaking in through names or notes (=, +, -, @ at the start), but keep negative numbers
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Build a CSV download (opens in Excel). */
export function csv(name: string, head: string[], rows: unknown[][]) {
  const body = "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"` } });
}

/** Signed-in HR, owner, auditor or manager; managers only get their team. */
export async function exportScope() {
  const s = await getSession();
  if (!s?.cid || !["owner", "hr", "auditor", "manager"].includes(s.role)) return null;
  await connect();
  if (s.role !== "manager") return { cid: s.cid, ids: null as null | string[] };
  const me = s.eid ? await Employee.find({ companyId: s.cid, $or: [{ managerId: s.eid }, { mentorId: s.eid }, { _id: s.eid }] }).select("_id").lean() : [];
  return { cid: s.cid, ids: me.map((m) => String(m._id)) };
}
