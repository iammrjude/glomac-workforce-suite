// packages/db/src/rate-limit.ts
import mongoose, { Schema, type Model } from "mongoose";

/**
 * Simple limits for things that could be abused: sign-in codes, password-reset emails and website forms.
 * Each attempt is saved for a short time; old ones are deleted automatically by MongoDB (TTL index).
 */
const rateHitSchema = new Schema({ key: { type: String, required: true }, at: { type: Date, required: true }, expiresAt: { type: Date, required: true } }, { versionKey: false });
rateHitSchema.index({ key: 1, at: -1 });
rateHitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const RateHit: Model<{ key: string; at: Date; expiresAt: Date }> = (mongoose.models.RateHit as Model<{ key: string; at: Date; expiresAt: Date }>) ?? mongoose.model("RateHit", rateHitSchema);

/**
 * Count one attempt for `key`. Returns false (and counts nothing) when there were already `limit`
 * attempts in the last `windowMs`, so the caller should refuse.
 */
export async function allow(key: string, limit: number, windowMs: number, now = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - windowMs);
  const used = await RateHit.countDocuments({ key, at: { $gt: since } });
  if (used >= limit) return false;
  await RateHit.create({ key, at: now, expiresAt: new Date(now.getTime() + windowMs) });
  return true;
}

/** Check several limits at once (for example per email and per network). All must pass. */
export async function allowAll(rules: Array<[key: string, limit: number, windowMs: number]>, now = new Date()) {
  for (const [key, limit, windowMs] of rules) {
    const since = new Date(now.getTime() - windowMs);
    if ((await RateHit.countDocuments({ key, at: { $gt: since } })) >= limit) return false;
  }
  await RateHit.insertMany(rules.map(([key, , windowMs]) => ({ key, at: now, expiresAt: new Date(now.getTime() + windowMs) })));
  return true;
}

/** The visitor's network address, from the headers Vercel sets. Used only for limits, never stored with their name. */
export function ipFrom(h: { get(name: string): string | null }): string {
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
}

/** Minutes and hours, for readable limits. */
export const MIN = 60_000, HOUR = 3_600_000;
