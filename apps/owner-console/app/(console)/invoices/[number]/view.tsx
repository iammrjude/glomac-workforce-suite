import Link from "next/link";
import { notFound } from "next/navigation";
import { Send, XCircle } from "lucide-react";
import { Company, Employee, Invoice, platformSettings, User } from "@workforce/db";
import { Badge, LinkBtn, Note } from "@/components/ui";
import { ConfirmSubmit, PrintButton, Submit } from "@/components/client";
import { naira, naira2, total, workspaceHost } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { dlong, dshort } from "@/lib/time";
import { invoiceStatus } from "../../companies/[id]/view";
import { sendReminder, voidInvoice } from "../actions";

const range = (a?: Date | null, b?: Date | null) => {
  if (!a || !b) return "—";
  const x = dlong(a).split(" "), y = dlong(b).split(" ");
  return x[1] === y[1] && x[2] === y[2] ? `${x[0]} – ${dlong(b)}` : `${dlong(a)} – ${dlong(b)}`;
};

/** O5: one invoice, laid out as the document the client receives. */
export async function InvoiceView({ ctx, number }: { ctx: Ctx; number: string }) {
  const inv = /^INV-\d{4}-\d{4,}$/.test(number) ? await Invoice.findOne({ number }).lean() : null;
  if (!inv) notFound();
  const [c, s, owner] = await Promise.all([Company.findById(inv.companyId).lean(), platformSettings(), User.findOne({ companyId: inv.companyId, role: "owner" }).sort({ createdAt: 1 }).lean()]);
  const ownerTitle = owner?.employeeId ? (await Employee.findById(owner.employeeId).select("jobTitle").lean())?.jobTitle : "";
  const [label, tone] = invoiceStatus(inv);
  const b = { company: "", product: "", address: "", salesEmail: "", rcNumber: "", tin: "", bankAccount: "", ...s.business };
  const vatPct = inv.amount ? Math.round(((inv.vat ?? 0) / inv.amount) * 1000) / 10 : s.billing?.vatPercent ?? 7.5;
  const missing = [!b.rcNumber && "RC", !b.tin && "TIN"].filter(Boolean);
  const lines = inv.lines?.length ? inv.lines : [{ description: `${inv.planKey ?? ""} plan`, detail: "", qty: 1, price: inv.amount ?? 0 }];
  const open = inv.status !== "paid" && !inv.void;
  return (
    <>
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="mb-1.5 text-[13px] text-muted"><Link href="/invoices" className="text-muted no-underline hover:text-navy">Invoices and payments</Link></nav>
          <h1>{inv.number}</h1>
          <p className="mt-1 text-sm text-muted">{c?.name ?? "Deleted company"} · {naira(total(inv))}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {open && ctx.can("invoices") ? <LinkBtn href={`/invoices/${inv.number}/paid`}>Mark as paid</LinkBtn> : null}
          <PrintButton>PDF</PrintButton>
          {open && ctx.can("invoices") ? <form action={sendReminder}><input type="hidden" name="number" value={inv.number} /><input type="hidden" name="back" value={`/invoices/${inv.number}`} /><Submit icon={<Send size={16} aria-hidden />} pending="Sending…">Send reminder</Submit></form> : null}
        </div>
      </div>
      {inv.failedAt && open ? <Note tone="coral" className="no-print">Card payment failed on {dshort(inv.failedAt)}{inv.failReason ? `: ${inv.failReason}` : ""}.</Note> : null}
      {inv.remindersSent?.length ? <p className="no-print -mt-2 text-[12.5px] text-muted">Reminders recorded: {inv.remindersSent.map((d) => dshort(d as unknown as Date)).join(", ")}</p> : null}
      <article className="mx-auto w-full max-w-205 rounded-2xl border border-line bg-white p-6 shadow-[0_8px_24px_rgb(16_24_40/.06)] sm:p-11 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-[10px] bg-navy font-display text-[15px] font-extrabold text-gold">WS</span>
            <div>
              <b className="block font-display text-lg text-navy">{b.company || "Glomac"}</b>
              <span className="block text-[13px] text-muted">{b.product || "Workforce Suite"} · {b.address || "Lagos, Nigeria"}</span>
              <span className="block text-[13px] text-muted">{b.salesEmail}{missing.length ? ` · ${missing.join(" and ")} to be added` : ` · RC ${b.rcNumber} · TIN ${b.tin}`}</span>
            </div>
          </div>
          <div className="text-right">
            <b className="block font-display text-[30px] font-extrabold text-navy">Invoice</b>
            <span className="block text-[13px] text-muted">{inv.number}</span>
            <Badge tone={tone} className="mt-1.5">{label}</Badge>
          </div>
        </header>
        <div className="mt-9 grid gap-6 text-[13.5px] sm:grid-cols-3">
          <div><span className="text-muted">Billed to</span><b className="mt-0.5 block text-ink">{c?.legalName || c?.name}</b><span className="block">{c?.address || c?.state}</span>{owner ? <span className="mt-0.5 block text-muted">Attn: {owner.name}{ownerTitle ? `, ${ownerTitle}` : ""}</span> : null}{c?.tin ? <span className="block text-muted">TIN {c.tin}</span> : null}</div>
          <div className="flex flex-col gap-3"><div><span className="text-muted">Issued</span><b className="block">{dlong(inv.issuedAt)}</b></div><div><span className="text-muted">Due</span><b className="block">{dlong(inv.dueAt)}</b></div>{inv.paidAt ? <div><span className="text-muted">Paid</span><b className="block">{dlong(inv.paidAt)}{inv.reference ? ` · ${inv.reference}` : ""}</b></div> : null}</div>
          <div className="flex flex-col gap-3"><div><span className="text-muted">Period</span><b className="block">{range(inv.periodStart, inv.periodEnd)}</b></div>{c ? <div><span className="text-muted">Workspace</span><b className="block break-all">{workspaceHost(c.slug)}</b></div> : null}</div>
        </div>
        <div className="mt-7 overflow-x-auto rounded-xl border border-line">
          <table className="t min-w-120">
            <thead><tr><th scope="col">Description</th><th scope="col" className="num">Qty</th><th scope="col" className="num">Price</th><th scope="col" className="num">Amount</th></tr></thead>
            <tbody>{lines.map((l, i) => <tr key={i}><td><span className={l.price ? "block font-semibold" : "block"}>{l.description}</span>{l.detail ? <span className="text-[12.5px] text-muted">{l.detail}</span> : null}</td><td className="num">{l.qty ?? 1}</td><td className="num">{l.price ? naira2(l.price) : "Included"}</td><td className="num">{naira2((l.price ?? 0) * (l.qty ?? 1))}</td></tr>)}</tbody>
          </table>
        </div>
        <dl className="mt-6 ml-auto flex w-full max-w-80 flex-col gap-2 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{naira2(inv.amount)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">VAT {vatPct}%</dt><dd>{naira2(inv.vat)}</dd></div>
          <div className="mt-2 flex items-baseline justify-between border-t-2 border-navy pt-3"><dt className="font-bold">Total {inv.status === "paid" ? "paid" : "due"}</dt><dd className="font-display text-[22px] font-extrabold text-navy">{naira2(total(inv))}</dd></div>
        </dl>
        {inv.status !== "paid" ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-teal-50 p-4 text-[13px] text-[#17635b]"><b className="block text-sm">Pay online</b>Card, bank transfer or USSD through Paystack. Online payment isn’t switched on yet; pay by bank transfer for now.</div>
            <div className="rounded-xl bg-surface p-4 text-[13px] text-muted"><b className="block text-sm text-ink">Pay by bank transfer</b>{b.bankAccount ? `${b.bankAccount}.` : "Glomac account details to be added."} Use {inv.number} as the reference.</div>
          </div>
        ) : null}
        <p className="mt-6 text-[12.5px] text-muted">Workspaces with invoices more than {s.billing?.readOnlyAfterDays ?? 30} days overdue move to read-only. Questions: {b.salesEmail}</p>
      </article>
      {open && ctx.role === "owner" ? (
        <form action={voidInvoice} className="no-print mx-auto flex w-full max-w-205 justify-end">
          <input type="hidden" name="number" value={inv.number} />
          <ConfirmSubmit message={`Cancel ${inv.number}? It stays on record, marked cancelled.`}><XCircle size={14} aria-hidden />Cancel invoice</ConfirmSubmit>
        </form>
      ) : null}
    </>
  );
}
