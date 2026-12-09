import { connect } from "@workforce/db";
import { getSession } from "@/lib/session";
import { MANAGER_SETS, teamNames } from "@/lib/report-scope";
import { readQuery } from "@/lib/reports";
import { csv } from "../export/csv";

/** The report builder's CSV (opens in Excel). */
export async function GET(req: Request) {
  const s = await getSession();
  if (!s?.cid || !["owner", "hr", "auditor", "manager"].includes(s.role)) return new Response("Not allowed", { status: 403 });
  await connect();
  const { ds, cols, f } = readQuery(new URL(req.url).searchParams, s.role);
  if (s.role === "manager" && !MANAGER_SETS.includes(ds.key)) return new Response("Not allowed", { status: 403 });
  const team = await teamNames(s.cid, s.role, s.eid);
  const rows = (await ds.rows(s.cid as never, f)).filter((r) => !team || team.has(String(r.name)));
  return csv(`report-${ds.key}`, cols.map((c) => c.label), rows.map((r) => cols.map((c) => r[c.key])));
}
