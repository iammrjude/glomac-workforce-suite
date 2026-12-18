// apps/hr/app/(app)/settings/billing/paid/page.tsx
import type { Metadata } from "next";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { LinkBtn } from "@/components/ui";
import { sp } from "@/lib/data";
import { confirmPayment, paystackReady } from "@/lib/paystack";
import { requireRole } from "@/lib/session";

export const instant = false;
export const metadata: Metadata = { title: "Payment" };

/** Where Paystack sends the person back after paying. We check the payment with Paystack before showing "paid". */
export default async function PaidPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await requireRole(["owner", "hr"]);
  const q = await searchParams;
  const reference = sp(q.reference) || sp(q.trxref);
  let r: { ok: boolean; number?: string; message: string; planChanged?: string } = { ok: false, message: "We didn’t get a payment reference back from Paystack." };
  if (reference && paystackReady()) {
    try { r = await confirmPayment(reference, ctx.user.name); } catch { r = { ok: false, message: "We couldn’t check the payment with Paystack just now. If money left your account, it will show as paid within a few minutes." }; }
  }
  return (
    <div className="card mx-auto flex w-full max-w-xl flex-col items-center gap-3 p-8 text-center">
      <span className={`grid size-14 place-items-center rounded-full ${r.ok ? "bg-teal-50 text-teal" : "bg-coral-50 text-coral"}`}>{r.ok ? <CheckCircle2 size={30} aria-hidden /> : <CircleAlert size={30} aria-hidden />}</span>
      <h1 className="font-display text-[22px] font-extrabold">{r.ok ? "Payment received" : "Payment not completed"}</h1>
      <p className="text-[14.5px] text-muted">{r.message}{r.ok ? ` A receipt has been emailed to the Company Owner.${r.planChanged ? ` You’re now on the ${r.planChanged} plan.` : ""}` : ""}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {r.number ? <LinkBtn href={`/settings/billing/invoices/${r.number}`}>View invoice</LinkBtn> : null}
        <LinkBtn variant="p" href="/settings/billing">Back to billing</LinkBtn>
      </div>
    </div>
  );
}
