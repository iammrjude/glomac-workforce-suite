// apps/hr/lib/paystack.test.ts
/** Tests for Paystack payments (paystack.ts): signatures, amounts and channels. Run with:  npm test -w hr */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

process.env.PAYSTACK_SECRET_KEY = "sk_test_0123456789abcdef";
const { invoiceOf, judgeTransaction, paystackReady, validSignature } = await import("./paystack.ts");

const inv = { amount: 50000, vat: 3750, status: "due" }; // ₦53,750
const tx = (o: Partial<Parameters<typeof judgeTransaction>[0]> = {}) => ({ status: "success", reference: "INV-2026-0042-m4x9k2", amount: 5_375_000, currency: "NGN", channel: "card", fees: 90_625, paid_at: "2026-12-18T09:30:00Z", metadata: { invoice: "INV-2026-0042" }, ...o });

describe("Paystack", () => {
  it("is ready only with a secret key", () => assert.equal(paystackReady(), true));
  it("accepts Paystack's signature and rejects anything else", () => {
    const body = JSON.stringify({ event: "charge.success", data: { reference: "x" } });
    const good = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY!).update(body).digest("hex");
    assert.equal(validSignature(body, good), true);
    assert.equal(validSignature(body, good.replace(/^./, "0")), false);
    assert.equal(validSignature(body + " ", good), false);
    assert.equal(validSignature(body, null), false);
  });
  it("finds the invoice from the payment", () => {
    assert.equal(invoiceOf(tx()), "INV-2026-0042");
    assert.equal(invoiceOf(tx({ metadata: null })), "INV-2026-0042");
    assert.equal(invoiceOf(tx({ metadata: '{"invoice":"INV-2026-0007"}' })), "INV-2026-0007");
  });
  it("records a successful card, transfer or USSD payment", () => {
    const card = judgeTransaction(tx(), inv);
    assert.deepEqual(card.ok && [card.method, card.fee], ["card", 906]);
    const ussd = judgeTransaction(tx({ channel: "ussd" }), inv);
    assert.equal(ussd.ok && ussd.method, "ussd");
    const transfer = judgeTransaction(tx({ channel: "bank_transfer" }), inv);
    assert.equal(transfer.ok && transfer.method, "transfer");
  });
  it("refuses a failed payment, a short amount or another currency", () => {
    assert.equal(judgeTransaction(tx({ status: "failed" }), inv).ok, false);
    assert.equal(judgeTransaction(tx({ status: "abandoned" }), inv).ok, false);
    assert.equal(judgeTransaction(tx({ amount: 5_374_999 }), inv).ok, false);
    assert.equal(judgeTransaction(tx({ currency: "USD" }), inv).ok, false);
  });
  it("never marks an invoice paid twice", () => {
    const r = judgeTransaction(tx(), { ...inv, status: "paid" });
    assert.equal(r.ok && r.already, true);
  });
});

it("payment mode comes only from the key: off, test or live", async () => {
  const { paystackMode, paystackReady } = await import("./paystack.ts");
  const before = process.env.PAYSTACK_SECRET_KEY;
  try {
    for (const [key, mode] of [["", "off"], ["pk_test_abc", "off"], ["sk_test_abc123", "test"], [" sk_live_abc123 ", "live"]] as const) {
      process.env.PAYSTACK_SECRET_KEY = key;
      assert.equal(paystackMode(), mode, `key "${key}"`);
      assert.equal(paystackReady(), mode !== "off");
    }
  } finally {
    if (before === undefined) delete process.env.PAYSTACK_SECRET_KEY; else process.env.PAYSTACK_SECRET_KEY = before;
  }
});
