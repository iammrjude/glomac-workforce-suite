/**
 * Tests for statutory remittances. Run with:  npm test -w hr
 * (The script runs Node with the react-server condition so the "server-only" import is allowed.)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { remittances, STEPS } from "./payroll.ts";

const day = (d: Date) => d.toISOString().slice(0, 10);

describe("remittances", () => {
  const list = remittances("2026-11", { paye: 250_000, pension: 80_000, gross: 1_000_000 }, 12_500);
  const by = Object.fromEntries(list.map((r) => [r.key, r]));

  it("lists PAYE, pension, NHF and NSITF", () => {
    assert.deepEqual(list.map((r) => r.key), ["paye", "pension", "nhf", "nsitf"]);
  });

  it("adds the employer's 10% to staff pension", () => {
    // 10% × (90% × 1,000,000) = 90,000 on top of the staff's 80,000
    assert.equal(by.pension!.amount, 170_000);
  });

  it("works out NSITF as 1% of gross and passes PAYE and NHF through", () => {
    assert.equal(by.nsitf!.amount, 10_000);
    assert.equal(by.paye!.amount, 250_000);
    assert.equal(by.nhf!.amount, 12_500);
  });

  it("sets the due dates in the following month", () => {
    assert.equal(day(by.paye!.due), "2026-12-10");
    assert.equal(day(by.pension!.due), "2026-12-07");
    assert.equal(day(by.nsitf!.due), "2026-12-16");
    assert.equal(day(by.nhf!.due), "2026-11-30"); // end of the pay month
  });

  it("rolls December over into January of the next year", () => {
    const dec = Object.fromEntries(remittances("2026-12", {}, 0).map((r) => [r.key, r]));
    assert.equal(day(dec.paye!.due), "2027-01-10");
    assert.equal(day(dec.nhf!.due), "2026-12-31");
  });

  it("handles a February end-of-month correctly", () => {
    const feb = Object.fromEntries(remittances("2028-02", {}, 0).map((r) => [r.key, r]));
    assert.equal(day(feb.nhf!.due), "2028-02-29"); // leap year
  });

  it("treats missing run totals as zero", () => {
    assert.ok(remittances("2026-05", {}, 0).every((r) => r.amount === 0));
  });

  it("names the state tax office", () => {
    assert.equal(remittances("2026-05", {}, 0, "Rivers")[0]!.name, "PAYE to Rivers State IRS");
  });
});

describe("payroll approval steps", () => {
  it("go from draft to paid in order", () => {
    assert.deepEqual(STEPS.map((s) => s.key), ["draft", "hr_checked", "finance_checked", "owner_approved", "paid"]);
  });
});
