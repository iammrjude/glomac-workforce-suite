// apps/hr/app/(app)/settings/billing/actions.ts
"use server";

import { redirect } from "next/navigation";
import { Invoice } from "@workforce/db";
import { fail, str } from "@/lib/actions";
import { hrLink } from "@/lib/emails";
import { paystackReady, startPayment } from "@/lib/paystack";
import { getCtx } from "@/lib/session";

/**
 * "Pay now": send the Company Owner or HR Officer to Paystack to pay an invoice by card, bank transfer or USSD.
 * Works even while the workspace is read-only, because paying is how it reopens.
 */
export async function payInvoice(fd: FormData) {
  const ctx = await getCtx();
  if (ctx.role !== "owner" && ctx.role !== "hr") redirect("/no-access");
  if (ctx.company.isGlomac) redirect("/settings/billing");
  const number = str(fd, "number");
  const back = number ? `/settings/billing/invoices/${number}` : "/settings/billing";
  if (!paystackReady()) fail(back, "Online payment isn’t switched on yet. Pay by bank transfer, using the invoice number as the reference.");
  const inv = await Invoice.findOne({ companyId: ctx.company._id, number }).lean();
  if (!inv || inv.void) fail("/settings/billing", "That invoice wasn’t found.");
  if (inv.status === "paid") fail(back, "This invoice is already paid.");
  let url = "";
  try {
    url = await startPayment(inv, ctx.user.email, hrLink("/settings/billing/paid"));
  } catch (e) {
    console.error("[paystack] start", e);
    fail(back, "We couldn’t reach Paystack just now. Please try again in a minute, or pay by bank transfer.");
  }
  redirect(url);
}
