import type { Metadata } from "next";
import { SlidersHorizontal } from "lucide-react";
import { Plan, platformSettings } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireArea } from "@/lib/session";
import { pricingOf } from "@/lib/data";
import { Plans } from "../view";
import { saveRules } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Pricing rules" };

export default async function RulesPage() {
  const ctx = await requireArea("plans");
  const [s, plans] = await Promise.all([platformSettings(), Plan.find({ active: true }).sort({ minPeople: 1 }).lean()]);
  const pr = pricingOf(s);
  const field = (id: string, label: string, v: number | null | undefined, hint?: string) => <div className="field"><label htmlFor={id}>{label}</label><input id={id} name={id} inputMode="numeric" defaultValue={v ?? ""} className="inp" />{hint ? <span className="hint">{hint}</span> : null}</div>;
  return (
    <>
      <Plans ctx={ctx} />
      <Dialog title="Pricing rules" icon={SlidersHorizontal} close="/plans" footer={<><LinkBtn href="/plans">Cancel</LinkBtn><Submit form="rules">Save rules</Submit></>}>
        <form id="rules" action={saveRules} className="grid gap-4 sm:grid-cols-2">
          <fieldset className="sm:col-span-2"><legend className="mb-2 text-[13px] font-semibold">Count as half a seat</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">{(["intern", "nysc", "apprentice", "casual"] as const).map((t) => <label key={t} className="flex items-center gap-2 text-sm"><input type="checkbox" name="half" value={t} defaultChecked={(pr.halfSeatTypes ?? []).includes(t)} className="size-4 accent-teal" />{{ intern: "Interns", nysc: "NYSC members", apprentice: "Apprentices", casual: "Casual workers" }[t]}</label>)}</div>
          </fieldset>
          {field("trialDays", "Free trial (days)", pr.trialDays)}
          <div className="field"><label htmlFor="trialPlan">Trial gives the features of</label><select id="trialPlan" name="trialPlan" defaultValue={pr.trialPlan ?? "medium"} className="inp">{plans.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}</select></div>
          {field("yearlyMonths", "Yearly billing: months charged for 12", pr.yearlyMonths)}
          {field("warnAtPercent", "Warn when seats reach (%)", pr.warnAtPercent)}
          {field("graceDays", "Grace period over the limit (days)", pr.graceDays)}
          {field("nonProfitDiscount", "Non-profit and school discount (%)", pr.nonProfitDiscount)}
        </form>
      </Dialog>
    </>
  );
}
