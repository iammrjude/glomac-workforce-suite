import "server-only";

/**
 * Statutory remittances for a pay period. Due dates follow the usual practice:
 * PAYE by the 10th of the next month (state IRS), pension within 7 days of paying salaries (PenCom),
 * NHF by the end of the month (FMBN), NSITF (employer 1%) by the 16th of the next month.
 * Ask your accountant to confirm them for your state.
 */
export function remittances(period: string, run: { paye?: number | null; pension?: number | null; gross?: number | null }, nhf: number, state = "Lagos") {
  const [y, m] = period.split("-").map(Number) as [number, number];
  const next = (day: number) => new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, day));
  const employerPension = (run.gross ?? 0) * 0.9 * 0.1; // 10% of basic+housing+transport (90% of gross in our split)
  return [
    { key: "paye", name: `PAYE to ${state} State IRS`, amount: run.paye ?? 0, due: next(10) },
    { key: "pension", name: "Pension to PFAs", amount: (run.pension ?? 0) + employerPension, due: next(7) },
    { key: "nhf", name: "NHF to FMBN", amount: nhf, due: new Date(Date.UTC(y, m, 0)) },
    { key: "nsitf", name: "NSITF (employer 1%)", amount: (run.gross ?? 0) * 0.01, due: next(16) },
  ];
}

export const STEPS = [
  { key: "draft", label: "Prepare" }, { key: "hr_checked", label: "HR check" }, { key: "finance_checked", label: "Finance approval" },
  { key: "owner_approved", label: "Owner approval" }, { key: "paid", label: "Pay and file" },
];
