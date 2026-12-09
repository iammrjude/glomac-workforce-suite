import { connect } from "@workforce/db";
import { getSession } from "@/lib/session";
import { GROUPS, workforce } from "@/lib/analytics";
import { csv } from "../csv";

/** Monthly headcount by staff type, as a CSV. */
export async function GET(req: Request) {
  const s = await getSession();
  if (!s?.cid || !["owner", "hr", "auditor"].includes(s.role)) return new Response("Not allowed", { status: 403 });
  await connect();
  const m = [3, 6, 12].find((x) => String(x) === new URL(req.url).searchParams.get("m")) ?? 12;
  const w = await workforce(s.cid as never, m);
  return csv("workforce-headcount", ["Month", ...GROUPS.map((g) => g.name), "Total"], w.series.map((r) => [r.label, ...r.values, r.values.reduce((a, b) => a + b, 0)]));
}
