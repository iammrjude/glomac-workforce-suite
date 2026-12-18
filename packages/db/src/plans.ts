// packages/db/src/plans.ts
import { Plan } from "./models.ts";

/**
 * The starting plans. Every plan has all features; plans differ by number of people, storage and support.
 * Prices are a starting point: the Console Owner changes them in the owner console (Plans and pricing → Publish changes).
 * List only features that work today; planned ones (API access, single sign-on and so on) are not listed.
 */
export const DEFAULT_PLANS = [
  { key: "free", name: "Free", minPeople: 1, maxPeople: 10, priceMonthly: 0, priceYearly: 0, storageGB: 1, features: ["Up to 10 people", "All features", "Works on any phone", "Email support"] },
  { key: "small", name: "Small", minPeople: 11, maxPeople: 50, priceMonthly: 50000, priceYearly: 500000, storageGB: 10, features: ["11 to 50 people", "All features", "Email support"] },
  { key: "medium", name: "Medium", minPeople: 51, maxPeople: 150, priceMonthly: 120000, priceYearly: 1200000, storageGB: 25, features: ["51 to 150 people", "All features", "Email and phone support"] },
  { key: "large", name: "Large", minPeople: 151, maxPeople: 500, priceMonthly: 280000, priceYearly: 2800000, storageGB: 100, features: ["151 to 500 people", "All features", "Priority support"] },
  { key: "enterprise", name: "Enterprise", minPeople: 501, maxPeople: 100000, priceMonthly: 0, priceYearly: 0, storageGB: 500, features: ["501 people or more", "All features", "Dedicated manager", "Custom contract"] },
] as const;

/** The first wording of each plan. A plan still showing exactly this text was never edited, so it is safe to update. */
const OLD_FEATURES: Record<string, string[]> = {
  free: ["Core HR and leave", "Mobile app", "1 admin"],
  small: ["Everything in Free", "Payroll and filings", "Recruitment", "5 admins"],
  medium: ["Everything in Small", "Performance and training", "Interns and logbooks", "Kiosk clock-in"],
  large: ["Everything in Medium", "Custom approval chains", "API access", "Priority support"],
  enterprise: ["Everything in Large", "Single sign-on", "Dedicated manager", "Custom contract"],
};

const same = (a: readonly string[] | undefined, b: readonly string[]) => !!a && a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Add any missing default plans, and update the wording of plans that still have the first, unedited wording.
 * Never changes prices or any plan the Console Owner has edited.
 */
export async function ensurePlans() {
  let added = 0, reworded = 0;
  for (const p of DEFAULT_PLANS) {
    const existing = await Plan.findOne({ key: p.key });
    if (!existing) {
      await Plan.create({ ...p, features: [...p.features] });
      added++;
    } else if (same(existing.features, OLD_FEATURES[p.key] ?? [])) {
      existing.features = [...p.features];
      await existing.save();
      reworded++;
    }
  }
  return { added, reworded };
}
