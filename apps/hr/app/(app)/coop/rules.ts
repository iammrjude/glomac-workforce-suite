/** Cooperative rules: after 6 months of saving, a member can take up to double what they've saved. */
export const MONTHS = 6;
export const eligibleFrom = (joined: Date) => { const d = new Date(joined); d.setUTCMonth(d.getUTCMonth() + MONTHS); return d; };
export const saved = (m: { contributions?: Array<{ amount?: number | null }> }) => (m.contributions ?? []).reduce((s, c) => s + (c.amount ?? 0), 0);
export const isEligible = (m: { joinedAt?: Date | null; contributions?: unknown[] }) => (m.contributions?.length ?? 0) >= MONTHS && !!m.joinedAt && eligibleFrom(m.joinedAt) <= new Date();
