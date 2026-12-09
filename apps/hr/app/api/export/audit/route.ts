import { connect } from "@workforce/db";
import { getSession } from "@/lib/session";
import { auditRows } from "@/app/(app)/settings/audit/query";
import { csv } from "../csv";

/** The audit log as a CSV for owner, HR and auditors. */
export async function GET(req: Request) {
  const s = await getSession();
  if (!s?.cid || !["owner", "hr", "auditor"].includes(s.role)) return new Response("Not allowed", { status: 403 });
  await connect();
  const u = new URL(req.url).searchParams;
  const rows = await auditRows(s.cid, { q: u.get("q") ?? "", action: u.get("action") ?? "", days: Number(u.get("days") || 30) }, 20000);
  return csv("audit-log", ["When", "Who", "Action", "Detail"], rows.map((r) => [r.createdAt ? new Date(r.createdAt).toISOString().replace("T", " ").slice(0, 16) : "", r.actor, r.action, r.target]));
}
