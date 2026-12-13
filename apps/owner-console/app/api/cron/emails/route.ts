// apps/owner-console/app/api/cron/emails/route.ts
import { connect } from "@workforce/db";
import { processQueue } from "@workforce/email";
import { cronAllowed, notAllowed } from "@/lib/cron";

export const maxDuration = 60;

/**
 * The email worker. Sends queued emails (payslips, reminders, reports) and tries failed ones again.
 * Runs every 15 minutes (vercel.json "schedules", or cron-job.org with the Authorization header).
 * Call with the header  Authorization: Bearer <CRON_SECRET>.
 */
export async function GET(req: Request) {
  if (!cronAllowed(req)) return notAllowed();
  await connect();
  const result = await processQueue({ max: 300, budgetMs: 50_000 });
  return Response.json({ ok: true, ...result });
}
export const POST = GET;
