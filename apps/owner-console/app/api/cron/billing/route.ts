import { timingSafeEqual } from "node:crypto";
import { connect } from "@workforce/db";
import { billingRun } from "@/lib/billing";

/**
 * Daily billing run. Call with the header  Authorization: Bearer <CRON_SECRET>
 * (Vercel Cron sends this automatically when CRON_SECRET is set). Without CRON_SECRET it is switched off.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const sent = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  if (secret.length < 16 || sent.length !== want.length || !timingSafeEqual(Buffer.from(sent), Buffer.from(want))) {
    return Response.json({ ok: false, error: "Not allowed." }, { status: 401 });
  }
  await connect();
  const result = await billingRun();
  return Response.json({ ok: true, ...result });
}
