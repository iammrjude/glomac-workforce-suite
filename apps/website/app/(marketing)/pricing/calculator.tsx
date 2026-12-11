"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClass, cn } from "@/components/ui";

export type CalcPlan = [limit: number, name: string, monthly: number, yearly: number];
/** Used until the live prices load. */
export const DEFAULT_PLANS: CalcPlan[] = [
  [10, "Free", 0, 0],
  [50, "Small", 50000, 500000],
  [150, "Medium", 120000, 1200000],
  [500, "Large", 280000, 2800000],
];
const naira = (n: number) => "₦" + n.toLocaleString("en-NG");

function Stepper({ label, sub, value, onChange }: { label: string; sub: string; value: number; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.max(0, Math.min(2000, v)));
  const btn = "grid size-11 place-items-center rounded-[10px] border border-[#d5dae1] bg-white text-lg font-semibold text-navy hover:border-navy";
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <div><b className="text-ink">{label}</b><p className="text-[13px] text-muted">{sub}</p></div>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} aria-label={`One fewer: ${label}`} onClick={() => set(value - 1)}>−</button>
        <input aria-label={label} inputMode="numeric" value={value} onChange={(e) => set(Number(e.target.value.replace(/\D/g, "")) || 0)} className="h-11 w-20 rounded-[10px] border border-[#d5dae1] text-center font-display text-lg font-extrabold text-navy" />
        <button type="button" className={btn} aria-label={`One more: ${label}`} onClick={() => set(value + 1)}>+</button>
        <button type="button" className="h-11 rounded-[10px] px-3 text-sm font-semibold text-teal hover:bg-teal-50" onClick={() => set(value + 10)}>+10</button>
      </div>
    </div>
  );
}

export function PriceCalculator({ plans = DEFAULT_PLANS, vat = 7.5 }: { plans?: CalcPlan[]; vat?: number }) {
  const [full, setFull] = useState(22);
  const [half, setHalf] = useState(6);
  const [yearly, setYearly] = useState(false);
  const seats = full + half / 2;
  const plan = plans.find((p) => seats <= p[0]);
  let name = "Enterprise", price = "Let’s talk", per = "", note = "Over 500 seats: custom price and contract.";
  if (plan) {
    name = plan[1];
    if (plan[2] === 0) { price = "₦0"; per = "free for ever"; note = "Upgrade any time as you grow."; }
    else if (yearly) { price = naira(plan[3]); per = `a year + ${vat}% VAT`; note = plan[2] * 12 > plan[3] ? `Yearly saves ${naira(plan[2] * 12 - plan[3])}.` : ""; }
    else { price = naira(plan[2]); per = `a month + ${vat}% VAT`; note = plan[2] * 12 > plan[3] ? `Switch to yearly and save ${naira(plan[2] * 12 - plan[3])}.` : ""; }
  }
  const tab = (on: boolean) => cn("h-10 flex-1 rounded-lg px-4 text-sm font-semibold sm:flex-none", on ? "bg-white text-navy shadow-[0_1px_2px_rgba(0,0,0,.08)]" : "text-muted");
  return (
    <div className="grid gap-6 rounded-3xl bg-surface p-5 sm:p-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:p-10">
      <div className="flex flex-col gap-4">
        <div><h2 className="font-display text-2xl font-extrabold sm:text-[30px]">What would you pay?</h2><p className="mt-1 text-muted">Tell us roughly how many people you have.</p></div>
        <Stepper label="Full-time, contract and part-time staff" sub="Count as 1 seat each" value={full} onChange={setFull} />
        <Stepper label="Interns, NYSC, apprentices and casual workers" sub="Count as ½ seat each" value={half} onChange={setHalf} />
        <div role="group" aria-label="Billing period" className="flex w-full gap-1 rounded-xl bg-[#e9ecf1] p-1 sm:w-auto sm:self-start">
          <button type="button" aria-pressed={!yearly} className={tab(!yearly)} onClick={() => setYearly(false)}>Monthly</button>
          <button type="button" aria-pressed={yearly} className={tab(yearly)} onClick={() => setYearly(true)}>Yearly</button>
        </div>
      </div>
      <div aria-live="polite" className="flex flex-col justify-center gap-2 rounded-2xl bg-navy p-6 text-white sm:p-8">
        <span className="text-sm text-[#c9d2e3]">{seats % 1 ? seats.toFixed(1) : seats} seats · {name} plan</span>
        <b className="font-display text-4xl font-extrabold sm:text-5xl">{price}</b>
        {per ? <span className="text-[#c9d2e3]">{per}</span> : null}
        {note ? <p className="mt-2 text-sm text-gold">{note}</p> : null}
        <Link href={plan ? "/sign-up" : "/contact?topic=demo"} className={buttonClass("gold", "lg", "mt-4")}>{plan ? "Start free trial" : "Talk to sales"}</Link>
      </div>
    </div>
  );
}
