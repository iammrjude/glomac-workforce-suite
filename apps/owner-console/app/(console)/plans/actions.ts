"use server";

import { Plan, platformEvent, PlatformSettings, platformSettings } from "@workforce/db";
import { done, fail, log, mutCtx, num, str } from "@/lib/actions";
import { naira } from "@/lib/data";

const KEYS = ["free", "small", "medium", "large"] as const;

/** Save the plan prices. New prices apply to invoices from now on; the website's pricing page shows them straight away. */
export async function publishPrices(fd: FormData) {
  const ctx = await mutCtx("plans");
  const changes: string[] = [];
  const updates: Array<[string, number, number]> = [];
  for (const k of KEYS) {
    const m = num(fd, `${k}-monthly`), y = num(fd, `${k}-yearly`);
    if (!Number.isFinite(m) || !Number.isFinite(y) || m < 0 || y < 0 || m > 1e8 || y > 1e9) fail("/plans", `Check the ${k} prices: use whole naira amounts.`);
    if (k === "free" && (m !== 0 || y !== 0)) fail("/plans", "The Free plan must stay at ₦0.");
    if (k !== "free" && y > m * 12) fail("/plans", `The ${k} yearly price is more than 12 months of the monthly price.`);
    updates.push([k, Math.round(m), Math.round(y)]);
  }
  for (const [k, m, y] of updates) {
    const p = await Plan.findOne({ key: k });
    if (!p) continue;
    if (p.priceMonthly !== m || p.priceYearly !== y) changes.push(`${p.name} ${naira(m)}/month, ${naira(y)}/year`);
    p.priceMonthly = m; p.priceYearly = y;
    await p.save();
  }
  if (!changes.length) done("/plans", "No prices changed.");
  await log(ctx, "Published plan prices", changes.join("; "));
  await platformEvent("settings", `Plan prices changed: ${changes.join("; ")}`, null, ctx.user.name);
  done("/plans", "Prices published. New invoices use them, and the pricing page shows them now.");
}

/** The ticked list shown for a plan on the pricing page and here. */
export async function savePlanFeatures(fd: FormData) {
  const ctx = await mutCtx("plans");
  const p = await Plan.findOne({ key: str(fd, "key") });
  if (!p) fail("/plans", "That plan wasn’t found.");
  const list = str(fd, "features").split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 12).map((x) => x.slice(0, 60));
  if (!list.length) fail(`/plans/${p.key}/features`, "Add at least one line.");
  const min = num(fd, "minPeople"), max = num(fd, "maxPeople"), storage = num(fd, "storageGB");
  if (!(min >= 0) || !(max >= min) || !(storage > 0)) fail(`/plans/${p.key}/features`, "Check the people range and storage.");
  p.features = list;
  p.minPeople = min; p.maxPeople = max; p.storageGB = storage;
  await p.save();
  await log(ctx, "Changed plan features", p.name);
  done("/plans", `${p.name} plan updated.`);
}

export async function saveRules(fd: FormData) {
  const ctx = await mutCtx("plans");
  const back = "/plans/rules";
  const n = (k: string, lo: number, hi: number) => { const v = num(fd, k); if (!(v >= lo && v <= hi)) fail(back, "Check the numbers: one of them is out of range."); return v; };
  const trialPlan = str(fd, "trialPlan");
  if (!(await Plan.exists({ key: trialPlan }))) fail(back, "Choose the plan trials get.");
  const half = ["intern", "nysc", "apprentice", "casual"].filter((t) => fd.getAll("half").includes(t));
  await PlatformSettings.updateOne({ key: "platform" }, { $set: {
    "pricing.halfSeatTypes": half, "pricing.trialDays": n("trialDays", 0, 90), "pricing.trialPlan": trialPlan, "pricing.yearlyMonths": n("yearlyMonths", 1, 12),
    "pricing.warnAtPercent": n("warnAtPercent", 50, 100), "pricing.graceDays": n("graceDays", 0, 60), "pricing.nonProfitDiscount": n("nonProfitDiscount", 0, 90),
  } }, { upsert: true });
  await log(ctx, "Changed pricing rules");
  done("/plans", "Pricing rules saved.");
}

export async function addAddOn(fd: FormData) {
  const ctx = await mutCtx("plans");
  const name = str(fd, "name").slice(0, 60), price = num(fd, "price");
  const unit = str(fd, "unit") === "each" ? "each" : "month";
  if (!name || !(price >= 0)) fail("/plans/add-ons", "Enter a name and a price.");
  const s = await platformSettings();
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || `addon-${Date.now()}`;
  if ((s.addOns ?? []).some((a) => a.key === key)) fail("/plans/add-ons", "There is already an add-on with that name.");
  await PlatformSettings.updateOne({ key: "platform" }, { $push: { addOns: { key, name, price, unit } } });
  await log(ctx, "Added add-on", `${name} · ${naira(price)} ${unit === "each" ? "each" : "a month"}`);
  done("/plans", `${name} added.`);
}

export async function removeAddOn(fd: FormData) {
  const ctx = await mutCtx("plans");
  const key = str(fd, "key");
  await PlatformSettings.updateOne({ key: "platform" }, { $pull: { addOns: { key } } });
  await log(ctx, "Removed add-on", key);
  done("/plans", "Add-on removed. Companies that had it keep it until you switch it off for them.");
}
