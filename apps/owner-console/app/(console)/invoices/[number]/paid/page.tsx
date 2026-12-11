import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { Invoice } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { naira, total } from "@/lib/data";
import { requireArea } from "@/lib/session";
import { InvoiceView } from "../view";
import { markPaid } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Mark as paid" };

export default async function MarkPaidPage({ params }: PageProps<"/invoices/[number]/paid">) {
  const ctx = await requireArea("invoices");
  const { number } = await params;
  const inv = /^INV-\d{4}-\d{4,}$/.test(number) ? await Invoice.findOne({ number }).lean() : null;
  if (!inv) notFound();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  return (
    <>
      <InvoiceView ctx={ctx} number={number} />
      <Dialog title="Mark as paid" sub={`${number} · ${naira(total(inv))}`} icon={CircleCheck} close={`/invoices/${number}`}
        footer={<><LinkBtn href={`/invoices/${number}`}>Cancel</LinkBtn><Submit form="paid-f">Mark as paid</Submit></>}>
        <form id="paid-f" action={markPaid} className="flex flex-col gap-4">
          <input type="hidden" name="number" value={number} />
          <fieldset><legend className="mb-2 text-[13px] font-semibold">How did they pay?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {([["bank", "Bank transfer to Glomac", "No fee"], ["card", "Card through Paystack", "1.5% + ₦100, max ₦2,000"], ["transfer", "Transfer through Paystack", "₦50 fee"], ["ussd", "USSD through Paystack", "1.5% fee"]] as const).map(([v, l, d], i) => (
                <label key={v} className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-line p-3 has-checked:border-teal has-checked:bg-teal-50"><input type="radio" name="method" value={v} defaultChecked={i === 0} className="mt-1 accent-teal" /><span><b className="block text-sm">{l}</b><span className="text-[12.5px] text-muted">{d}</span></span></label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field"><label htmlFor="paidAt">Date received</label><input id="paidAt" name="paidAt" type="date" max={today} defaultValue={today} className="inp" /></div>
            <div className="field"><label htmlFor="reference">Bank or Paystack reference</label><input id="reference" name="reference" maxLength={80} className="inp" /></div>
          </div>
          <p className="text-[12.5px] text-muted">If this was their only overdue invoice, a read-only workspace is unlocked straight away.</p>
        </form>
      </Dialog>
    </>
  );
}
