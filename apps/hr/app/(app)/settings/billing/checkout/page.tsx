// apps/hr/app/(app)/settings/billing/checkout/page.tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Plan, platformSettings } from "@workforce/db";
import { Card, LinkBtn, Note, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { naira, sp } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { paystackReady } from "@/lib/paystack";
import { requestPlan } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Change plan" };

/** N3: choose a billing period and how to pay, then ask Glomac for an invoice. */
export default async function CheckoutPage({ searchParams }: PageProps<"/settings/billing/checkout">) {
  const ctx = await requireRole(["owner", "hr"]);
  if (ctx.company.isGlomac) redirect("/settings/billing");
  const q = await searchParams;
  const plans = await Plan.find({ active: true, priceMonthly: { $gt: 0 } }).sort({ priceMonthly: 1 }).lean();
  const plan = plans.find((p) => p.key === sp(q.plan)) ?? plans[0];
  if (!plan) return <Note>No plans are set up yet. Contact Glomac.</Note>;
  const yearly = sp(q.period) === "yearly";
  const amount = yearly ? plan.priceYearly : plan.priceMonthly;
  const vatPct = (await platformSettings()).billing?.vatPercent ?? 7.5;
  const vat = Math.round((amount * vatPct) / 100);
  const online = paystackReady();
  return (
    <form action={requestPlan} className="flex flex-col gap-5">
      <input type="hidden" name="plan" value={plan.key} />
      <PageHead title={`Move to ${plan.name}`} sub={`For ${plan.minPeople || 1}–${plan.maxPeople} people`} crumbs={[{ label: "Plan & billing", href: "/settings/billing" }]} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Card title="Plan">
            <div className="flex flex-wrap gap-2">{plans.map((p) => <LinkBtn key={p.key} small variant={p.key === plan.key ? "p" : "s"} href={`/settings/billing/checkout?plan=${p.key}${yearly ? "&period=yearly" : ""}`}>{p.name}</LinkBtn>)}</div>
          </Card>
          <Card title="Billing period">
            <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="sr-only">Billing period</legend>
              {([["monthly", `Monthly · ${naira(plan.priceMonthly)}`, ""], ["yearly", `Yearly · ${naira(plan.priceYearly)}`, "2 months free"]] as const).map(([k, l, s]) => (
                <label key={k} className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-line p-3.5 has-checked:border-teal has-checked:bg-teal-50"><input type="radio" name="period" value={k} defaultChecked={yearly === (k === "yearly")} className="accent-teal" /><span><b className="block text-[14px]">{l}</b>{s ? <span className="text-[12.5px] text-teal">{s}</span> : null}</span></label>
              ))}
            </fieldset>
          </Card>
          <Card title="Pay with">
            <fieldset className="flex flex-col gap-3"><legend className="sr-only">Payment method</legend>
              <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-line p-3.5 has-checked:border-teal has-checked:bg-teal-50"><input type="radio" name="method" value="transfer" defaultChecked className="accent-teal" /><span><b className="block text-[14px]">Bank transfer</b><span className="text-[12.5px] text-muted">Glomac sends an invoice with the account to pay into</span></span></label>
              {online ? (
                <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-line p-3.5 has-checked:border-teal has-checked:bg-teal-50"><input type="radio" name="method" value="paystack" className="accent-teal" /><span><b className="block text-[14px]">Card, bank transfer or USSD (Paystack)</b><span className="text-[12.5px] text-muted">Pay now. Your plan changes as soon as the payment goes through.</span></span></label>
              ) : (
                <label className="flex items-center gap-3 rounded-[10px] border border-line p-3.5 opacity-60"><input type="radio" name="method" value="paystack" disabled className="accent-teal" /><span><b className="block text-[14px]">Card, bank transfer or USSD (Paystack)</b><span className="text-[12.5px] text-muted">Not switched on yet</span></span></label>
              )}
            </fieldset>
          </Card>
        </div>
        <Card title="Summary">
          <dl className="flex flex-col gap-2 text-[14px]">
            <div className="flex justify-between"><dt>{plan.name} plan · {yearly ? "yearly" : "monthly"}</dt><dd>{naira(amount)}</dd></div>
            <div className="flex justify-between text-muted"><dt>VAT {vatPct}%</dt><dd>{naira(vat)}</dd></div>
            <div className="mt-2 flex justify-between border-t border-line pt-3 font-display text-[18px] font-bold"><dt>Total</dt><dd>{naira(amount + vat)}</dd></div>
          </dl>
          <Submit className="mt-4 w-full">Request invoice for {naira(amount + vat)}</Submit>
          <p className="mt-3 text-[12.5px] text-muted">Your plan changes when Glomac receives the payment. The amounts above don’t yet include credit for time left on your current plan; Glomac adjusts the invoice for that.</p>
        </Card>
      </div>
    </form>
  );
}
