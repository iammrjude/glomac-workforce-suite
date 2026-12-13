/**
 * Tests for the payroll rules in payroll.ts. Run with:  npm test -w @workforce/db
 * Every expected figure below was worked out by hand from the rules, not copied from the code's output.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculatePay, MINIMUM_WAGE, PAYE_BANDS, payeAnnual } from "./payroll.ts";

describe("payeAnnual (yearly PAYE on taxable income)", () => {
  it("is zero for no income, negative income and the first ₦800,000", () => {
    assert.equal(payeAnnual(0), 0);
    assert.equal(payeAnnual(-50_000), 0);
    assert.equal(payeAnnual(800_000), 0);
  });

  it("charges 15% on the next ₦2,200,000", () => {
    assert.equal(payeAnnual(1_000_000), 30_000); // 200,000 × 15%
    assert.equal(payeAnnual(3_000_000), 330_000); // 2,200,000 × 15%
  });

  it("adds each band in turn", () => {
    assert.equal(payeAnnual(12_000_000), 1_950_000); // 330,000 + 9,000,000 × 18%
    assert.equal(payeAnnual(25_000_000), 4_680_000); // + 13,000,000 × 21% = 2,730,000
    assert.equal(payeAnnual(50_000_000), 10_430_000); // + 25,000,000 × 23% = 5,750,000
  });

  it("charges 25% above ₦50,000,000", () => {
    assert.equal(payeAnnual(60_000_000), 12_930_000); // + 10,000,000 × 25%
  });

  it("never goes down as income goes up", () => {
    let last = -1;
    for (let income = 0; income <= 80_000_000; income += 250_000) {
      const tax = payeAnnual(income);
      assert.ok(tax >= last, `tax fell at ₦${income}`);
      last = tax;
    }
  });

  it("has bands that add up to ₦50,000,000 before the top rate", () => {
    const finite = PAYE_BANDS.filter(([size]) => Number.isFinite(size)).reduce((s, [size]) => s + size, 0);
    assert.equal(finite, 50_000_000);
  });
});

describe("calculatePay: full-time staff", () => {
  // ₦500,000 a month, default rent (15% of yearly gross = ₦900,000):
  // basic 250,000 · housing 125,000 · transport 75,000 · other 50,000
  // pension 8% × 450,000 = 36,000 · NHF 2.5% × 250,000 = 6,250
  // rent relief min(500,000, 20% × 900,000) = 180,000
  // taxable 6,000,000 − 432,000 − 75,000 − 180,000 = 5,313,000
  // PAYE 330,000 + 2,313,000 × 18% = 746,340 a year → 62,195 a month
  const p = calculatePay(500_000, "full_time");

  it("splits gross into basic, housing, transport and other", () => {
    assert.deepEqual([p.basic, p.housing, p.transport, p.other], [250_000, 125_000, 75_000, 50_000]);
  });

  it("takes pension and NHF", () => {
    assert.equal(p.pension, 36_000);
    assert.equal(p.nhf, 6_250);
  });

  it("works out PAYE after pension, NHF and rent relief", () => {
    assert.equal(p.paye, 62_195);
  });

  it("pays the rest as net pay", () => {
    assert.equal(p.wht, 0);
    assert.equal(p.coop, 0);
    assert.equal(p.net, 395_555);
  });

  it("caps rent relief at ₦500,000 a year", () => {
    // taxable 6,000,000 − 432,000 − 75,000 − 500,000 = 4,993,000 → 688,740 a year
    assert.equal(calculatePay(500_000, "full_time", { annualRent: 5_000_000 }).paye, 57_395);
  });

  it("gives no rent relief when rent is ₦0", () => {
    // taxable 5,493,000 → 778,740 a year
    assert.equal(calculatePay(500_000, "full_time", { annualRent: 0 }).paye, 64_895);
  });

  it("takes cooperative savings as a share of gross", () => {
    const c = calculatePay(500_000, "full_time", { coopPercent: 5 });
    assert.equal(c.coop, 25_000);
    assert.equal(c.net, 370_555);
  });

  it("treats contract and part-time staff the same as full-time", () => {
    for (const type of ["contract", "part_time"]) {
      assert.deepEqual(calculatePay(500_000, type), p, type);
    }
  });

  it("charges PAYE on a modest salary above the minimum wage", () => {
    // ₦100,000: pension 7,200 · NHF 1,250 · relief 36,000 a year
    // taxable 1,200,000 − 86,400 − 15,000 − 36,000 = 1,062,600 → 262,600 × 15% = 39,390 a year
    const m = calculatePay(100_000, "full_time");
    assert.equal(m.paye, 3_282.5);
    assert.equal(m.net, 88_267.5);
  });
});

describe("calculatePay: minimum wage", () => {
  it("charges no PAYE at or below ₦70,000 a month", () => {
    assert.equal(MINIMUM_WAGE, 70_000);
    const m = calculatePay(70_000, "full_time");
    assert.equal(m.paye, 0);
    assert.equal(m.pension, 5_040); // 8% × 63,000
    assert.equal(m.nhf, 875); // 2.5% × 35,000
    assert.equal(m.net, 64_085);
    assert.equal(calculatePay(60_000, "intern").paye, 0);
  });
});

describe("calculatePay: other staff types", () => {
  it("takes only 5% withholding tax from consultants", () => {
    const c = calculatePay(300_000, "consultant");
    assert.deepEqual([c.wht, c.pension, c.nhf, c.paye, c.net], [15_000, 0, 0, 0, 285_000]);
  });

  it("takes only PAYE from interns, NYSC members, apprentices and casual staff", () => {
    for (const type of ["intern", "nysc", "apprentice", "casual"]) {
      // ₦100,000 × 12 = 1,200,000 → 400,000 × 15% = 60,000 a year → 5,000 a month
      const s = calculatePay(100_000, type);
      assert.deepEqual([s.pension, s.nhf, s.wht, s.paye, s.net], [0, 0, 0, 5_000, 95_000], type);
    }
  });
});

describe("calculatePay: always adds up", () => {
  it("returns zeros for zero or negative pay", () => {
    for (const gross of [0, -10_000]) {
      const z = calculatePay(gross, "full_time");
      assert.ok(Object.values(z).every((v) => v === 0), `₦${gross}`);
    }
  });

  it("keeps net pay equal to gross minus every deduction, and never negative", () => {
    for (const type of ["full_time", "consultant", "intern", "casual"]) {
      for (let gross = 10_000; gross <= 5_000_000; gross += 37_337) {
        const b = calculatePay(gross, type, { coopPercent: 3 });
        const deductions = b.pension + b.nhf + b.paye + b.wht + b.coop;
        assert.ok(Math.abs(b.gross - deductions - b.net) < 0.05, `${type} ₦${gross}`);
        assert.ok(b.net >= 0, `${type} ₦${gross} net below zero`);
        assert.ok(Math.abs(b.basic + b.housing + b.transport + b.other - b.gross) < 0.05, `${type} ₦${gross} split`);
      }
    }
  });

  it("rounds every figure to kobo", () => {
    const b = calculatePay(123_456.789, "full_time");
    for (const [k, v] of Object.entries(b)) assert.equal(Math.round(v * 100), v * 100, k);
  });
});
