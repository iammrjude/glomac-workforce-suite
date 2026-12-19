// apps/hr/lib/paystack.ts
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { Invoice, Plan } from "@workforce/db";
import { invoiceTotal, recordInvoicePayment, recordPaymentProblem } from "@workforce/email";

/**
 * Paystack payments for Glomac invoices: card, bank transfer and USSD.
 * Setting (Vercel, HR workspace project): PAYSTACK_SECRET_KEY (sk_test_… for testing, sk_live_… for real payments).
 * Webhook URL for the Paystack dashboard: https://<HR workspace address>/api/paystack/webhook
 * Until the key is set, "Pay now" is hidden and invoices are paid by bank transfer as before.
 * Switching from test to live is only a change of this key (and the webhook URL in Paystack's live settings): no code changes.
 * Full steps: SETUP-PAYMENTS.md.
 */
const API = "https://api.paystack.co";
const key = () => (process.env.PAYSTACK_SECRET_KEY ?? "").trim();
export const paystackReady = () => /^sk_(test|live)_\w+/.test(key());
/** "off" (no key), "test" (sk_test_…: no real money) or "live" (sk_live_…: real payments). Read from the key, so nothing else needs changing. */
export const paystackMode = (): "off" | "test" | "live" => (!paystackReady() ? "off" : key().startsWith("sk_live_") ? "live" : "test");

/** Paystack's payment channels we offer. */
const CHANNELS = ["card", "bank_transfer", "ussd", "bank"];
/** How each Paystack channel is recorded on the invoice. */
const METHOD: Record<string, string> = { card: "card", ussd: "ussd", bank_transfer: "transfer", bank: "transfer", dedicated_nuban: "transfer" };

export type PaystackTx = { status: string; reference: string; amount: number; currency: string; channel: string; fees?: number | null; paid_at?: string | null; metadata?: { invoice?: string } | string | null };

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json", ...(init?.headers ?? {}) }, cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: T };
  if (!res.ok || !body.status || !body.data) throw new Error(body.message || `Paystack answered ${res.status}`);
  return body.data;
}

/** Start a payment: returns the Paystack checkout address to send the person to. */
export async function startPayment(inv: { number: string; amount?: number | null; vat?: number | null }, email: string, callbackUrl: string) {
  const data = await call<{ authorization_url: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email, amount: Math.round(invoiceTotal(inv) * 100), currency: "NGN", channels: CHANNELS, callback_url: callbackUrl,
      // A new reference for each try, so a failed or abandoned try never blocks the next one.
      reference: `${inv.number}-${Date.now().toString(36)}`,
      metadata: { invoice: inv.number },
    }),
  });
  return data.authorization_url;
}

export const invoiceOf = (tx: PaystackTx) => {
  const m = typeof tx.metadata === "string" ? (() => { try { return JSON.parse(tx.metadata) as { invoice?: string }; } catch { return {}; } })() : tx.metadata ?? {};
  return m.invoice || tx.reference.replace(/-[a-z0-9]+$/, "");
};

/**
 * Ask Paystack directly whether a payment went through, and if it did, mark the invoice paid.
 * The amount must cover the invoice, in naira. Safe to call more than once for the same payment.
 */
export async function confirmPayment(reference: string, by: string): Promise<{ ok: boolean; number?: string; message: string; planChanged?: string }> {
  if (!/^[\w-]{6,100}$/.test(reference)) return { ok: false, message: "That payment reference isn’t valid." };
  const tx = await call<PaystackTx>(`/transaction/verify/${encodeURIComponent(reference)}`);
  return applyTransaction(tx, by);
}

/**
 * Checks on a transaction Paystack reports, before an invoice is marked paid (no database: tested in paystack.test.ts).
 * Returns what to record, or why not.
 */
export function judgeTransaction(tx: PaystackTx, inv: { amount?: number | null; vat?: number | null; status?: string | null }):
  | { ok: true; already: boolean; method: string; fee: number; paidAt: Date }
  | { ok: false; message: string } {
  if (inv.status === "paid") return { ok: true, already: true, method: "", fee: 0, paidAt: new Date() };
  if (tx.status !== "success") return { ok: false, message: tx.status === "abandoned" ? "The payment wasn’t finished. You can try again." : "The payment didn’t go through. You can try again, or pay by bank transfer." };
  if (tx.currency !== "NGN" || tx.amount < Math.round(invoiceTotal(inv) * 100)) return { ok: false, message: "The amount paid doesn’t match the invoice. Glomac will contact you." };
  return { ok: true, already: false, method: METHOD[tx.channel] ?? "card", fee: Math.round((tx.fees ?? 0) / 100), paidAt: tx.paid_at ? new Date(tx.paid_at) : new Date() };
}

/** What we do with a transaction Paystack reports: check it, then mark the invoice paid. */
export async function applyTransaction(tx: PaystackTx, by: string) {
  const number = invoiceOf(tx);
  const inv = await Invoice.findOne({ number });
  if (!inv) {
    // Money may have left their account: the Glomac team must see this.
    if (tx.status === "success") await recordPaymentProblem({ number: "", reference: tx.reference, reason: `payment received for an unknown invoice ${number}`, by });
    return { ok: false, number, message: "We couldn’t find the invoice for this payment. Contact Glomac with the payment reference." };
  }
  const j = judgeTransaction(tx, inv);
  if (!j.ok) {
    // An abandoned payment (closed the page) isn't a problem; a failed card or a wrong amount is.
    if (tx.status === "success") await recordPaymentProblem({ number, reference: tx.reference, reason: `paid ₦${Math.round(tx.amount / 100).toLocaleString("en-NG")} ${tx.currency}, which doesn’t match the invoice`, by, companyId: inv.companyId });
    else if (tx.status === "failed") await recordPaymentProblem({ number, reference: tx.reference, reason: "card or bank payment failed on Paystack", by, companyId: inv.companyId });
    return { ok: false, number, message: j.message };
  }
  if (j.already) {
    // Paystack's webhook often arrives before the person is back on our page: still tell them their new plan.
    const plan = inv.kind === "plan_change" && inv.planKey ? await Plan.findOne({ key: inv.planKey }).select("name").lean() : null;
    return { ok: true, number, message: `Payment received. Invoice ${number} is paid.`, planChanged: plan?.name ?? "" };
  }
  const r = await recordInvoicePayment(inv, { method: j.method, paidAt: j.paidAt, reference: tx.reference, fee: j.fee, by });
  return { ok: true, number, message: `Payment received. Invoice ${number} is paid.`, planChanged: r.planChanged };
}

/** Paystack signs every webhook with the secret key (HMAC SHA-512 of the raw body). */
export function validSignature(rawBody: string, signature: string | null) {
  if (!paystackReady() || !signature) return false;
  const expected = createHmac("sha512", key()).update(rawBody).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
