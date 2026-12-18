// apps/hr/app/(app)/settings/billing/invoices/[number]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Invoice, Plan } from "@workforce/db";
import { Badge, LinkBtn, PageHead } from "@/components/ui";
import { PrintButton, Submit } from "@/components/client";
import { paystackReady } from "@/lib/paystack";
import { payInvoice } from "../../actions";
import { naira } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { dlong, invoicePeriod } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Invoice" };

/** A printable invoice from Glomac. */
export default async function InvoicePage({ params }: PageProps<"/settings/billing/invoices/[number]">) {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  const inv = await Invoice.findOne({ companyId: ctx.company._id, number: (await params).number }).lean();
  if (!inv) notFound();
  const plan = await Plan.findOne({ key: inv.planKey }).lean();
  const c = ctx.company;
  const canPay = inv.status !== "paid" && !inv.void && paystackReady() && (ctx.role === "owner" || ctx.role === "hr");
  return (
    <>
      <PageHead title={inv.number} crumbs={[{ label: "Plan & billing", href: "/settings/billing" }]} actions={<><LinkBtn href="/settings/billing">Back</LinkBtn><PrintButton />{canPay ? <form action={payInvoice}><input type="hidden" name="number" value={inv.number} /><Submit pending="Opening Paystack…">Pay now</Submit></form> : null}</>} />
      <article className="card mx-auto w-full max-w-3xl p-6 sm:p-10">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div><p className="font-display text-[20px] font-extrabold text-navy">Glomac Workforce Suite</p><p className="text-[13px] text-muted">The Glomac Group · Lagos, Nigeria</p></div>
          <div className="text-right"><p className="font-display text-[18px] font-bold">Invoice</p><p className="text-[13px]">{inv.number}</p><Badge tone={inv.status === "paid" ? "green" : inv.status === "overdue" ? "coral" : "gold"} className="mt-1">{inv.status === "paid" ? "Paid" : inv.status === "overdue" ? "Overdue" : "Due"}</Badge></div>
        </header>
        <div className="grid gap-4 py-5 text-[14px] sm:grid-cols-2">
          <div><p className="text-[12px] font-semibold tracking-wide text-muted uppercase">Billed to</p><p className="font-semibold">{c.legalName || c.name}</p><p className="text-muted">{c.address}</p>{c.tin ? <p className="text-muted">TIN {c.tin}</p> : null}</div>
          <div className="sm:text-right"><p><span className="text-muted">Issued </span>{inv.issuedAt ? dlong(inv.issuedAt) : ""}</p><p><span className="text-muted">Due </span>{inv.dueAt ? dlong(inv.dueAt) : ""}</p>{inv.paidAt ? <p><span className="text-muted">Paid </span>{dlong(inv.paidAt)}</p> : null}</div>
        </div>
        <table className="t">
          <thead><tr><th>Item</th><th className="num">Amount</th></tr></thead>
          <tbody>
            <tr><td>Workforce Suite {plan?.name ?? inv.planKey} plan · {invoicePeriod(inv.period)}</td><td className="num">{naira(inv.amount)}</td></tr>
            <tr><td className="text-muted">VAT 7.5%</td><td className="num">{naira(inv.vat)}</td></tr>
            <tr><td className="font-bold">Total</td><td className="num font-display text-[17px] font-bold">{naira((inv.amount ?? 0) + (inv.vat ?? 0))}</td></tr>
          </tbody>
        </table>
        {inv.status !== "paid" ? <p className="mt-5 text-[13px] text-muted">{paystackReady() ? "Pay online with Pay now (card, bank transfer or USSD through Paystack), or" : "Pay"} by bank transfer to the account Glomac gives you, using {inv.number} as the reference.</p> : null}
      </article>
    </>
  );
}
