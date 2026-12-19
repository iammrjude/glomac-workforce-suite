// apps/hr/app/(app)/settings/billing/invoices/[number]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Invoice, Plan, platformSettings } from "@workforce/db";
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
  const [plan, settings] = await Promise.all([Plan.findOne({ key: inv.planKey }).lean(), platformSettings()]);
  const biz = settings.business;
  const vatPct = inv.amount ? Math.round(((inv.vat ?? 0) / inv.amount) * 1000) / 10 : settings.billing?.vatPercent ?? 7.5;
  const c = ctx.company;
  const canPay = inv.status !== "paid" && !inv.void && paystackReady() && (ctx.role === "owner" || ctx.role === "hr");
  return (
    <>
      <PageHead title={inv.number} crumbs={[{ label: "Plan & billing", href: "/settings/billing" }]} actions={<><LinkBtn href="/settings/billing">Back</LinkBtn><PrintButton />{canPay ? <form action={payInvoice}><input type="hidden" name="number" value={inv.number} /><Submit pending="Opening Paystack…">Pay now</Submit></form> : null}</>} />
      <article className="card mx-auto w-full max-w-3xl p-6 sm:p-10">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div><p className="font-display text-[20px] font-extrabold text-navy">Glomac Workforce Suite</p><p className="text-[13px] text-muted">{biz?.company || "Glomac"} · {biz?.address || "Lagos, Nigeria"}</p>{biz?.rcNumber ? <p className="text-[13px] text-muted">RC {biz.rcNumber}{biz.tin ? ` · TIN ${biz.tin}` : ""}</p> : null}</div>
          <div className="text-right"><p className="font-display text-[18px] font-bold">Invoice</p><p className="text-[13px]">{inv.number}</p><Badge tone={inv.void ? "gray" : inv.status === "paid" ? "green" : inv.status === "overdue" ? "coral" : "gold"} className="mt-1">{inv.void ? "Cancelled" : inv.status === "paid" ? "Paid" : inv.status === "overdue" ? "Overdue" : "Due"}</Badge></div>
        </header>
        <div className="grid gap-4 py-5 text-[14px] sm:grid-cols-2">
          <div><p className="text-[12px] font-semibold tracking-wide text-muted uppercase">Billed to</p><p className="font-semibold">{c.legalName || c.name}</p><p className="text-muted">{c.address}</p>{c.tin ? <p className="text-muted">TIN {c.tin}</p> : null}</div>
          <div className="sm:text-right"><p><span className="text-muted">Issued </span>{inv.issuedAt ? dlong(inv.issuedAt) : ""}</p><p><span className="text-muted">Due </span>{inv.dueAt ? dlong(inv.dueAt) : ""}</p>{inv.paidAt ? <p><span className="text-muted">Paid </span>{dlong(inv.paidAt)}</p> : null}</div>
        </div>
        <table className="t">
          <thead><tr><th>Item</th><th className="num">Amount</th></tr></thead>
          <tbody>
            <tr><td>Workforce Suite {plan?.name ?? inv.planKey} plan · {invoicePeriod(inv.period)}</td><td className="num">{naira(inv.amount)}</td></tr>
            <tr><td className="text-muted">VAT {vatPct}%</td><td className="num">{naira(inv.vat)}</td></tr>
            <tr><td className="font-bold">Total</td><td className="num font-display text-[17px] font-bold">{naira((inv.amount ?? 0) + (inv.vat ?? 0))}</td></tr>
          </tbody>
        </table>
        {inv.void ? <p className="mt-5 text-[13px] font-semibold text-coral">This invoice was cancelled. Nothing is owed on it.</p> : inv.status !== "paid" ? (
          <div className="mt-5 rounded-xl bg-surface p-4 text-[13.5px]">
            <b className="block">How to pay</b>
            {paystackReady() ? <p className="mt-1 text-muted">Online: press <b>Pay now</b> to pay by card, bank transfer or USSD through Paystack. It’s marked paid straight away.</p> : null}
            <p className="mt-1 text-muted">Bank transfer: {biz?.bankAccount ? <b className="text-ink">{biz.bankAccount}</b> : "Glomac will send the account details"}. Use <b className="text-ink">{inv.number}</b> as the reference. Glomac marks it paid when the money arrives.</p>
          </div>
        ) : null}
      </article>
    </>
  );
}
