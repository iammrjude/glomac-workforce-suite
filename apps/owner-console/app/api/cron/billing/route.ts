// apps/owner-console/app/api/cron/billing/route.ts
import { connect } from "@workforce/db";
import { processQueue } from "@workforce/email";
import { dailyRun } from "@/lib/billing";
import { cronAllowed, notAllowed } from "@/lib/cron";

export const maxDuration = 60;

/**
 * The daily run (05:00 UTC = 6 am Lagos): new monthly/yearly invoices, overdue invoices and reminders,
 * read-only and suspended workspaces, trial and licence notices, and scheduled report emails.
 * Then it sends what it can of the email queue; the email worker sends the rest.
 * Call with the header  Authorization: Bearer <CRON_SECRET>. Without CRON_SECRET it is switched off.
 */
export async function GET(req: Request) {
  if (!cronAllowed(req)) return notAllowed();
  await connect();
  const result = await dailyRun();
  const emails = await processQueue({ max: 100, budgetMs: 25_000 });
  return Response.json({ ok: true, ...result, emails });
}
export const POST = GET;
