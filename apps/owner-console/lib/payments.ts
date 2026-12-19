// apps/owner-console/lib/payments.ts
import "server-only";
import { platformSettings } from "@workforce/db";
import { urls } from "@workforce/email";

export type PayMode = "off" | "test" | "live" | "unknown";
export const PAY_MODE_TEXT: Record<PayMode, string> = {
  off: "Off · bank transfer only",
  test: "Test mode · no real money",
  live: "Live · real payments",
  unknown: "Couldn’t reach the HR workspace",
};

/**
 * The payment mode the HR workspace is in. Paystack's key lives in the HR workspace's settings (PAYSTACK_SECRET_KEY),
 * so the console asks it rather than keeping a second copy of the key. Switching test → live needs no code change.
 */
export async function paymentStatus(): Promise<{ mode: PayMode; webhook: string; production: boolean }> {
  const webhook = `${urls.hr()}/api/paystack/webhook`;
  const production = process.env.VERCEL_ENV === "production";
  try {
    const r = await fetch(`${urls.hr()}/api/paystack/status`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    const j = (await r.json()) as { mode?: string; webhook?: string };
    const mode = (["off", "test", "live"] as const).find((m) => m === j.mode) ?? "unknown";
    return { mode, webhook: j.webhook || webhook, production };
  } catch {
    return { mode: "unknown", webhook, production };
  }
}

/** The "how to pay" line for invoice and reminder emails: Glomac's bank account, and Pay now when online payment is on. */
export async function payNote(number: string) {
  const [s, st] = await Promise.all([platformSettings(), paymentStatus()]);
  const bank = (s.business?.bankAccount ?? "").trim();
  const online = st.mode === "test" || st.mode === "live";
  const transfer = bank ? `pay by bank transfer to ${bank}, using ${number} as the reference` : `pay by bank transfer, using ${number} as the reference`;
  return online ? `Open the invoice and press Pay now to pay by card, bank transfer or USSD, or ${transfer}.` : `Please ${transfer}.`;
}
