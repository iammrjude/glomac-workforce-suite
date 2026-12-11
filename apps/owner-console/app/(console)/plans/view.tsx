import Link from "next/link";
import { Check, ExternalLink, Pencil, Plus, X } from "lucide-react";
import { Company, Plan, platformSettings } from "@workforce/db";
import { Badge, Card, LinkBtn, PageHead, cn } from "@/components/ui";
import { Submit } from "@/components/client";
import { naira, pricingOf, websiteUrl } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { publishPrices, removeAddOn } from "./actions";

const fmt = (n?: number | null) => (n ?? 0).toLocaleString("en-NG");
const HALF: Record<string, string> = { intern: "Interns", nysc: "NYSC", apprentice: "apprentices", casual: "casual workers" };

/** O6: plans and pricing. */
export async function Plans({ ctx }: { ctx: Ctx }) {
  void ctx;
  const [plans, counts, s] = await Promise.all([
    Plan.find({ active: true }).sort({ minPeople: 1 }).lean(),
    Company.aggregate<{ _id: string; n: number }>([{ $match: { isGlomac: { $ne: true } } }, { $group: { _id: "$planKey", n: { $sum: 1 } } }]),
    platformSettings(),
  ]);
  const n = new Map(counts.map((c) => [c._id, c.n]));
  const top = [...plans].filter((p) => p.key !== "enterprise" && p.key !== "free").sort((a, b) => (n.get(b.key) ?? 0) - (n.get(a.key) ?? 0))[0]?.key;
  const pr = pricingOf(s);
  const halfText = (pr.halfSeatTypes ?? []).map((t) => HALF[t] ?? t).join(", ").replace(/, ([^,]*)$/, " and $1").replace(/^./, (x) => x.toUpperCase());
  const trialPlan = plans.find((p) => p.key === pr.trialPlan)?.name ?? pr.trialPlan;
  return (
    <>
      <PageHead title="Plans and pricing" sub="Priced per company, by size. Changes apply to new invoices only."
        actions={<><a href={`${websiteUrl()}/pricing`} target="_blank" rel="noopener noreferrer" className="btn bs">Preview pricing page<ExternalLink size={14} aria-hidden /></a><Submit form="prices" pending="Publishing…">Publish changes</Submit></>} />
      <form id="prices" action={publishPrices} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 min-[85rem]:grid-cols-5">
        {plans.map((p) => {
          const custom = p.key === "enterprise";
          return (
            <section key={p.key} className={cn("card flex flex-col", p.key === top && "border-2 border-teal")} aria-labelledby={`plan-${p.key}`}>
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 id={`plan-${p.key}`}>{p.name}</h2><Badge tone="gray">{n.get(p.key) ?? 0} compan{(n.get(p.key) ?? 0) === 1 ? "y" : "ies"}</Badge></div>
              <p className="mt-3">{custom ? <b className="font-display text-[28px] font-extrabold text-navy">Custom</b> : <><b className="font-display text-[28px] font-extrabold text-navy">{naira(p.priceMonthly)}</b><span className="text-[13px] text-muted"> / month</span></>}</p>
              <p className="text-[13px] text-muted">{p.maxPeople > 9999 ? `${p.minPeople}+` : `${p.minPeople}–${p.maxPeople}`} people</p>
              {!custom ? (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="field"><label htmlFor={`${p.key}-monthly`} className="text-[12.5px]!">Monthly (₦)</label><input id={`${p.key}-monthly`} name={`${p.key}-monthly`} defaultValue={fmt(p.priceMonthly)} inputMode="numeric" readOnly={p.key === "free"} className="inp h-10! px-2! text-[13.5px]!" /></div>
                  <div className="field"><label htmlFor={`${p.key}-yearly`} className="text-[12.5px]!">Yearly (₦)</label><input id={`${p.key}-yearly`} name={`${p.key}-yearly`} defaultValue={fmt(p.priceYearly)} inputMode="numeric" readOnly={p.key === "free"} className="inp h-10! px-2! text-[13.5px]!" /></div>
                </div>
              ) : null}
              <ul className="mt-4 mb-5 flex flex-col gap-2 text-[13.5px]">{p.features.map((f) => <li key={f} className="flex items-start gap-2"><Check size={15} className="mt-0.5 shrink-0 text-teal" aria-hidden />{f}</li>)}</ul>
              <LinkBtn href={`/plans/${p.key}/features`} small icon={Pencil} className="mt-auto w-full">Edit features</LinkBtn>
            </section>
          );
        })}
      </form>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Pricing rules" action={<Link href="/plans/rules">Edit</Link>}>
          <dl className="list">
            {([[halfText || "Half-seat worker types", halfText ? "Count as ½ seat" : "None: everyone is 1 seat"], ["Free trial", `${pr.trialDays ?? 14} days of ${trialPlan}, no card needed`], ["Yearly billing", `${pr.yearlyMonths ?? 10} months’ price for 12`],
              ["Over the plan limit", `Warn at ${pr.warnAtPercent ?? 90}%, upgrade prompt at 100%, ${pr.graceDays ?? 15}-day grace`], ["Non-profits and schools", `${pr.nonProfitDiscount ?? 20}% discount on request`]] as const).map(([k, v]) => (
              <div key={k} className="justify-between gap-4"><dt className="text-sm">{k}</dt><dd className="m-0 text-right text-sm font-semibold">{v}</dd></div>
            ))}
          </dl>
        </Card>
        <Card title="Add-ons (monthly)" action={<LinkBtn small href="/plans/add-ons" icon={Plus}>New add-on</LinkBtn>}>
          <ul className="list">
            {(s.addOns ?? []).map((a) => (
              <li key={a.key} className="justify-between">
                <span className="text-sm">{a.name}</span>
                <span className="flex items-center gap-2"><b className="text-sm">{naira(a.price)}{a.unit === "each" ? " each" : ""}</b>
                  <form action={removeAddOn} className="contents"><input type="hidden" name="key" value={a.key ?? ""} /><button className="grid size-7 place-items-center rounded-md text-muted hover:bg-coral-50 hover:text-coral" aria-label={`Remove ${a.name}`}><X size={14} aria-hidden /></button></form>
                </span>
              </li>
            ))}
            {!s.addOns?.length ? <li className="text-sm text-muted">No add-ons yet.</li> : null}
          </ul>
        </Card>
      </div>
    </>
  );
}
