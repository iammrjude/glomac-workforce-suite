// apps/hr/app/(app)/settings/billing/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, FileText } from "lucide-react";
import { Invoice, Plan } from "@workforce/db";
import { Badge, Bar, Card, LinkBtn, Note, PageHead, Table } from "@/components/ui";
import { naira } from "@/lib/data";
import { HALF_SEAT, seatUsage } from "@/lib/metrics";
import { requireRole } from "@/lib/session";
import { Submit } from "@/components/client";
import { paystackReady } from "@/lib/paystack";
import { payInvoice } from "./actions";
import { dlong, invoicePeriod } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Plan and billing" };

const range = (p: { minPeople?: number | null; maxPeople?: number | null }) => (p.maxPeople && p.maxPeople < 100000 ? `${p.minPeople || 1}–${p.maxPeople} people` : `${p.minPeople}+ people`);

/** L14: plan, seats and invoices. */
export default async function BillingPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const c = ctx.company;
  if (c.isGlomac) {
    // Glomac's own workspace is never billed: no plan, seats or invoices to show.
    return (
      <>
        <PageHead title="Plan and billing" sub={c.name} crumbs={[{ label: "Settings" }]} />
        <Card title="Glomac’s own workspace">
          <p className="text-[14px] text-muted">This workspace is never billed. All features are on, and there’s no limit on the number of staff.</p>
        </Card>
      </>
    );
  }
  const [plans, invoices, use] = await Promise.all([Plan.find({ active: true }).sort({ minPeople: 1 }).lean(), Invoice.find({ companyId: c._id }).sort({ issuedAt: -1 }).limit(24).lean(), seatUsage(c._id, c.planKey ?? "free")]);
  const plan = use.plan;
  const yearly = c.billing === "yearly";
  const price = plan ? (yearly ? plan.priceYearly : plan.priceMonthly) : 0;
  const next = plans.find((p) => p.priceMonthly > (plan?.priceMonthly ?? 0) && p.minPeople > (plan?.minPeople ?? -1));
  const left = Math.max(0, use.max - use.seats);
  const due = invoices.filter((i) => i.status !== "paid" && !i.void);
  const online = paystackReady();
  return (
    <>
      <PageHead title="Plan and billing" sub={`${c.name} · billed ${yearly ? "yearly" : "monthly"} by Glomac`} crumbs={[{ label: "Settings" }]} actions={<>{!yearly && plan && plan.priceMonthly > 0 ? <LinkBtn href={`/settings/billing/checkout?plan=${plan.key}&period=yearly`}>Switch to yearly · save 2 months</LinkBtn> : null}{next ? <LinkBtn variant="p" icon={ArrowUpRight} href={`/settings/billing/checkout?plan=${next.key}`}>Upgrade plan</LinkBtn> : null}</>} />
      {due.length ? <Note tone="coral">{due.length} invoice{due.length === 1 ? " is" : "s are"} waiting for payment: {naira(due.reduce((s, i) => s + (i.amount ?? 0) + (i.vat ?? 0), 0))} in total.</Note> : null}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card title={`${plan?.name ?? "Free"} plan`} sub={price ? `${naira(price)} + 7.5% VAT ${yearly ? "a year" : "a month"}` : "No charge"} action={<Badge tone={c.status === "trial" ? "gold" : c.status === "active" ? "green" : "coral"}>{c.status === "trial" ? `Trial${c.trialEndsAt ? ` until ${dlong(c.trialEndsAt)}` : ""}` : c.status === "active" ? "Active" : "Read-only"}</Badge>}>
          <div className="flex items-baseline justify-between text-[14px]"><span className="text-muted">Seats used</span><b className="font-display text-[18px]">{use.seats} of {use.max}</b></div>
          <Bar value={Math.min(100, (use.seats / Math.max(1, use.max)) * 100)} tone={use.seats > use.max ? "coral" : "teal"} className="mt-2" label="Seats used" />
          <p className="mt-2 text-[13px] text-muted">{use.seats > use.max ? `You’re ${use.seats - use.max} seats over your plan. Upgrade to keep adding people.` : `You can add ${Math.floor(left)} more full-time staff, or ${Math.floor(left * 2)} interns, before moving up a plan.`}</p>
        </Card>
        <Card title="How seats are counted">
          <ul className="list text-[14px]"><li className="justify-between"><span>Full-time, contract, part-time, consultants</span><b>1 seat</b></li><li className="justify-between"><span>{HALF_SEAT.map((t) => t === "nysc" ? "NYSC" : t[0]!.toUpperCase() + t.slice(1)).join(", ")}</span><b>½ seat</b></li><li className="justify-between"><span>People who have left</span><b>Free</b></li></ul>
        </Card>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => {
          const mine = p.key === plan?.key;
          return (
            <Card key={p.key} className={mine ? "border-teal! ring-1 ring-teal" : ""}>
              <div className="flex items-center justify-between"><h3 className="font-display text-[16px] font-bold">{p.name}</h3>{mine ? <Badge tone="teal">Your plan</Badge> : null}</div>
              <p className="mt-2">{p.priceMonthly || p.key === "free" ? <><b className="font-display text-[22px]">{naira(p.priceMonthly)}</b><span className="text-[13px] text-muted"> / month</span></> : <b className="font-display text-[22px]">Custom price</b>}</p>
              <p className="text-[13px] text-muted">{range(p)}</p>
              <ul className="mt-3 flex flex-col gap-1 text-[13px]">{p.features.slice(0, 5).map((f) => <li key={f}>· {f}</li>)}</ul>
              {!mine && p.priceMonthly > 0 ? <Link href={`/settings/billing/checkout?plan=${p.key}`} className="btn bs mt-4 w-full">{p.priceMonthly > (plan?.priceMonthly ?? 0) ? "Upgrade" : "Switch"}</Link> : null}
            </Card>
          );
        })}
      </div>
      <Card pad={false} title="Invoices">
        <Table
          caption="Invoices"
          empty="No invoices yet."
          cols={[{ label: "Invoice" }, { label: "Date", hide: "md" }, { label: "Item", hide: "md" }, { label: "Amount", num: true }, { label: "Status" }, { label: "" }]}
          rows={invoices.map((i) => {
            const st = i.void ? <Badge tone="gray">Cancelled</Badge> : <Badge tone={i.status === "paid" ? "green" : i.status === "overdue" ? "coral" : "gold"}>{i.status === "paid" ? "Paid" : i.status === "overdue" ? "Overdue" : "Due"}</Badge>;
            const pay = online && i.status !== "paid" && !i.void ? <form key="p" action={payInvoice}><input type="hidden" name="number" value={i.number} /><Submit small pending="Opening…">Pay now</Submit></form> : null;
            const item = `${plans.find((p) => p.key === i.planKey)?.name ?? i.planKey} plan · ${invoicePeriod(i.period)}`;
            return { key: i.number, href: `/settings/billing/invoices/${i.number}`, cells: [<span key="n" className="inline-flex items-center gap-2 font-semibold"><FileText size={15} className="text-muted" aria-hidden />{i.number}</span>, i.issuedAt ? dlong(i.issuedAt) : "", item, naira((i.amount ?? 0) + (i.vat ?? 0)), st, pay], phone: { title: i.number, sub: `${item} · ${naira((i.amount ?? 0) + (i.vat ?? 0))}`, right: st, meta: pay ?? undefined } };
          })}
        />
      </Card>
      <p className="text-[12.5px] text-muted">{online ? "Pay an invoice online with Pay now: card, bank transfer or USSD through Paystack. It’s marked paid straight away. You can also pay by bank transfer; the Glomac team marks it paid when the money arrives." : "Pay invoices by bank transfer; the Glomac team sends the account details with each invoice and marks it paid when the money arrives."}</p>
    </>
  );
}
