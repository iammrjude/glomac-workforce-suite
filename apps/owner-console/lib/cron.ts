// apps/owner-console/lib/cron.ts
import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * Scheduled calls must send  Authorization: Bearer <CRON_SECRET>.
 * Vercel (Cron Jobs and Schedules) adds it automatically when CRON_SECRET is set; on cron-job.org, add the header yourself.
 * Without a CRON_SECRET of 16+ characters, the scheduled routes are switched off.
 */
export function cronAllowed(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const sent = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return secret.length >= 16 && sent.length === want.length && timingSafeEqual(Buffer.from(sent), Buffer.from(want));
}

export const notAllowed = () => Response.json({ ok: false, error: "Not allowed." }, { status: 401 });
