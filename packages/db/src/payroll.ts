/**
 * Nigerian payroll calculator (2026 PAYE bands under the Nigeria Tax Act 2025).
 * IMPORTANT: have an accountant confirm these rates before real payroll is run.
 */

export const PAYE_BANDS: Array<[number, number]> = [
  [800_000, 0],
  [2_200_000, 0.15],
  [9_000_000, 0.18],
  [13_000_000, 0.21],
  [25_000_000, 0.23],
  [Number.POSITIVE_INFINITY, 0.25],
];

/** National minimum wage per month (Minimum Wage Act 2024). */
export const MINIMUM_WAGE = 70_000;

export function payeAnnual(taxable: number): number {
  let tax = 0;
  let left = Math.max(0, taxable);
  for (const [size, rate] of PAYE_BANDS) {
    const part = Math.min(left, size);
    tax += part * rate;
    left -= part;
    if (left <= 0) break;
  }
  return tax;
}

export type PayBreakdown = {
  gross: number; basic: number; housing: number; transport: number; other: number;
  pension: number; nhf: number; paye: number; wht: number; coop: number; net: number;
};

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Monthly pay for one person.
 * Split: basic 50%, housing 25%, transport 15%, other 10%.
 * Pension 8% of basic+housing+transport; NHF 2.5% of basic; rent relief 20% of rent up to ₦500,000 a year.
 * Consultants: 5% withholding tax only. Interns, NYSC, apprentices and casual staff: PAYE only.
 */
export function calculatePay(monthlyGross: number, staffType: string, opts: { coopPercent?: number; annualRent?: number } = {}): PayBreakdown {
  const gross = Math.max(0, monthlyGross);
  const basic = gross * 0.5, housing = gross * 0.25, transport = gross * 0.15, other = gross * 0.1;
  const coop = opts.coopPercent ? gross * (opts.coopPercent / 100) : 0;
  let pension = 0, nhf = 0, paye = 0, wht = 0;
  if (staffType === "consultant") {
    wht = gross * 0.05;
  } else if (["intern", "nysc", "apprentice", "casual"].includes(staffType)) {
    paye = payeAnnual(gross * 12) / 12;
  } else {
    pension = (basic + housing + transport) * 0.08;
    nhf = basic * 0.025;
    const rent = opts.annualRent ?? gross * 12 * 0.15;
    const relief = Math.min(500_000, rent * 0.2);
    const taxable = gross * 12 - pension * 12 - nhf * 12 - relief;
    paye = payeAnnual(taxable) / 12;
  }
  // Workers earning the national minimum wage (₦70,000 a month) or less pay no PAYE.
  if (gross <= MINIMUM_WAGE) paye = 0;
  const net = gross - pension - nhf - paye - wht - coop;
  return {
    gross: round(gross), basic: round(basic), housing: round(housing), transport: round(transport), other: round(other),
    pension: round(pension), nhf: round(nhf), paye: round(paye), wht: round(wht), coop: round(coop), net: round(net),
  };
}
