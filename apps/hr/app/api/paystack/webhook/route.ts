// apps/hr/app/api/paystack/webhook/route.ts
import { connect } from "@workforce/db";
import { confirmPayment, validSignature } from "@/lib/paystack";

/**
 * Paystack tells us here when a payment succeeds, even if the person closed the page before coming back.
 * Paste this address into the Paystack dashboard (Settings → API keys & webhooks): https://<HR workspace address>/api/paystack/webhook
 * Every message must carry Paystack's signature; we then double-check the payment with Paystack before marking anything paid.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-paystack-signature"))) return new Response("Invalid signature", { status: 401 });
  let event: { event?: string; data?: { reference?: string } } = {};
  try { event = JSON.parse(raw); } catch { return new Response("Bad request", { status: 400 }); }
  if (event.event === "charge.success" && event.data?.reference) {
    await connect();
    try { await confirmPayment(event.data.reference, "Paystack"); } catch (e) { console.error("[paystack] webhook", e); return new Response("Retry later", { status: 500 }); }
  }
  return new Response("ok");
}
