// apps/website/app/(marketing)/pricing/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { Plan, platformSettings } from "@workforce/db";
import { ButtonLink, H2, PageHero, Wrap, cn } from "@/components/ui";
import { pageDb } from "@/lib/db";
import { DEFAULT_PLANS, PriceCalculator, type CalcPlan } from "./calculator";

export const metadata: Metadata = { title: "Pricing" };

type Card = { name: string; price: string; size: string; items: string[]; cta: string; popular?: boolean };
const naira = (n: number) => "₦" + n.toLocaleString("en-NG");

/** Shown while the live prices load (and if the database can't be reached). */
const DEFAULT_CARDS: Card[] = [
  { name: "Free", price: "₦0", size: "1–10 people", items: ["Up to 10 people", "All features", "Works on any phone", "Email support"], cta: "Start free" },
  { name: "Small", price: "₦50,000", size: "11–50 people · or ₦500,000 a year", items: ["11 to 50 people", "All features", "Email support"], cta: "Start 14-day trial", popular: true },
  { name: "Medium", price: "₦120,000", size: "51–150 people · or ₦1,200,000 a year", items: ["51 to 150 people", "All features", "Email and phone support"], cta: "Start 14-day trial" },
  { name: "Large", price: "₦280,000", size: "151–500 people · or ₦2,800,000 a year", items: ["151 to 500 people", "All features", "Priority support"], cta: "Start 14-day trial" },
];

function Cards({ cards }: { cards: Card[] }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((p) => (
        <li key={p.name} className={cn("relative flex flex-col gap-4 rounded-[14px] border bg-white p-6", p.popular ? "border-teal shadow-[0_12px_32px_rgba(31,122,112,.15)]" : "border-line")}>
          {p.popular ? <span className="absolute -top-3 left-6 rounded-full bg-teal px-3 py-1 text-xs font-bold text-white">Most popular</span> : null}
          <h3 className="text-lg font-bold">{p.name}</h3>
          <div><b className="font-display text-[32px] font-extrabold text-navy">{p.price}</b><span className="text-muted"> / month</span></div>
          <p className="text-sm text-muted">{p.size}</p>
          <ul className="flex flex-col gap-2.5 text-[15px]">{p.items.map((t) => <li key={t} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-teal" aria-hidden />{t}</li>)}</ul>
          <ButtonLink href="/sign-up" variant={p.popular ? "primary" : "secondary"} className="mt-auto">{p.cta}</ButtonLink>
        </li>
      ))}
    </ul>
  );
}

/** The plans and prices Glomac sets in the owner console. */
async function livePlans(): Promise<{ cards: Card[]; calc: CalcPlan[]; vat: number } | null> {
  try {
    await pageDb();
    const [plans, s] = await Promise.all([Plan.find({ active: true, key: { $ne: "enterprise" } }).sort({ minPeople: 1 }).lean(), platformSettings()]);
    if (!plans.length) return null;
    const trial = s.pricing?.trialDays ?? 14;
    const cards = plans.map((p) => ({
      name: p.name, price: naira(p.priceMonthly ?? 0),
      size: `${p.minPeople}–${p.maxPeople} people${p.priceYearly ? ` · or ${naira(p.priceYearly)} a year` : ""}`,
      items: p.features.filter((f) => !/^Everything in /i.test(f)), cta: p.priceMonthly ? `Start ${trial}-day trial` : "Start free", popular: p.key === "small",
    }));
    return { cards, calc: plans.map((p) => [p.maxPeople, p.name, p.priceMonthly ?? 0, p.priceYearly ?? 0] as CalcPlan), vat: s.billing?.vatPercent ?? 7.5 };
  } catch {
    return null;
  }
}
async function LiveCards() {
  const live = await livePlans();
  return <Cards cards={live?.cards ?? DEFAULT_CARDS} />;
}
async function LiveCalculator() {
  const live = await livePlans();
  return <PriceCalculator plans={live?.calc ?? DEFAULT_PLANS} vat={live?.vat ?? 7.5} />;
}


const FAQ = [
  ["What counts as a seat?", "Each full-time, contract, part-time or consultant worker is one seat. Interns, NYSC members, apprentices and casual workers are half a seat."],
  ["What happens if we grow past our plan?", "Nothing stops working. We’ll contact you to move you to the plan that fits your size."],
  ["How do we pay?", "By card, bank transfer or USSD through Paystack. Every invoice includes 7.5% VAT."],
  ["Can we leave?", "Yes. Export all your data to Excel at any time and cancel from Plan and billing."],
];

export default function Pricing() {
  return (
    <>
      <PageHero center eyebrow="Pricing" title="One price for your whole company" lead="Pick a plan by the size of your company. Every plan includes all features, works on any phone, and comes with free setup help." />
      <section className="py-12 sm:py-16">
        <Wrap className="flex flex-col gap-5">
          <Suspense fallback={<Cards cards={DEFAULT_CARDS} />}><LiveCards /></Suspense>
          <div className="flex flex-col gap-4 rounded-[14px] border border-line bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
            <div><h3 className="text-lg font-bold">Enterprise · 501+ people</h3><p className="mt-1 text-muted">All features, a dedicated manager and a custom contract.</p></div>
            <ButtonLink href="/contact?topic=demo" variant="navy">Talk to sales</ButtonLink>
          </div>
        </Wrap>
      </section>
      <section className="pb-12 sm:pb-16"><Wrap><Suspense fallback={<PriceCalculator />}><LiveCalculator /></Suspense></Wrap></section>
      <section className="pb-16 sm:pb-20 lg:pb-22">
        <Wrap className="flex flex-col gap-8">
          <H2>Questions</H2>
          <dl className="grid gap-x-12 gap-y-8 md:grid-cols-2">
            {FAQ.map(([q, a]) => <div key={q}><dt className="font-display text-lg font-bold text-navy">{q}</dt><dd className="mt-2 leading-relaxed text-muted">{a}</dd></div>)}
          </dl>
        </Wrap>
      </section>
    </>
  );
}
