import "server-only";
import type { Types } from "mongoose";
import { AuditLog } from "@workforce/db";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The audit log, filtered by text, action and how far back. */
export async function auditRows(companyId: Types.ObjectId | string, f: { q?: string; action?: string; days?: number }, limit = 300) {
  const filter: Record<string, unknown> = { companyId };
  if (f.action) filter.action = f.action;
  if (f.days) filter.createdAt = { $gte: new Date(Date.now() - f.days * 864e5) };
  if (f.q) { const r = new RegExp(esc(f.q.slice(0, 60)), "i"); filter.$or = [{ actor: r }, { action: r }, { target: r }]; }
  return AuditLog.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
}
