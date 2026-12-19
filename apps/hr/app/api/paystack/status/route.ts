// apps/hr/app/api/paystack/status/route.ts
import { connection } from "next/server";
import { paystackMode } from "@/lib/paystack";
import { hrLink } from "@/lib/emails";

/**
 * Which payment mode the HR workspace is in, for the owner console's Owner settings → Billing.
 * "off" (no key), "test" (sk_test_… key: no real money) or "live" (sk_live_… key). Never shows the key itself.
 */
export async function GET() {
  await connection(); // read the key on each request, not once at build time
  return Response.json({ mode: paystackMode(), webhook: hrLink("/api/paystack/webhook") }, { headers: { "Cache-Control": "no-store" } });
}
