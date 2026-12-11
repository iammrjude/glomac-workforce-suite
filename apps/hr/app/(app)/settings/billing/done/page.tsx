import type { Metadata } from "next";
import { invoicePeriod } from "@/lib/time";
import { CheckCircle2 } from "lucide-react";
import { Invoice, Plan } from "@workforce/db";
import { LinkBtn } from "@/components/ui";
import { naira, sp } from "@/lib/data";
import { requireRole } from "@/lib/session";

export const instant = false;
export const metadata: Metadata = { title: "Invoice requested" };

/** N4: after asking for a plan change. */
export default async function DonePage({ searchParams }: PageProps<"/settings/billing/done">) {
  const ctx = await requireRole(["owner", "hr"]);
  const inv = await Invoice.findOne({ companyId: ctx.company._id, number: sp((await searchParams).inv) }).lean();
  const plan = inv ? await Plan.findOne({ key: inv.planKey }).lean() : null;
  return (
    <div className="card mx-auto flex w-full max-w-xl flex-col items-center gap-3 p-8 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-teal-50 text-teal"><CheckCircle2 size={30} aria-hidden /></span>
      <h1 className="font-display text-[22px] font-extrabold">{inv ? `Invoice ${inv.number} created` : "Request sent"}</h1>
      {inv ? <p className="text-[14.5px] text-muted">{plan?.name} plan · {invoicePeriod(inv.period)} · {naira((inv.amount ?? 0) + (inv.vat ?? 0))} including VAT. Glomac will send the bank details to pay into. Your plan switches as soon as the payment arrives.</p> : <p className="text-muted">Glomac will be in touch.</p>}
      <div className="mt-2 flex flex-wrap justify-center gap-2">{inv ? <LinkBtn href={`/settings/billing/invoices/${inv.number}`}>View invoice</LinkBtn> : null}<LinkBtn variant="p" href="/settings/billing">Back to billing</LinkBtn></div>
    </div>
  );
}
