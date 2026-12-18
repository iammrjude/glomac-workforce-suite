// packages/db/src/payroll-rules.ts

/**
 * Who may move a payroll run to its next step. The steps (and who does each):
 *   1. Being prepared  → HR check:        HR Officer (or Company Owner)
 *   2. HR check        → Finance check:   Finance Officer; if the company has no Finance Officer, the HR Officer (recorded as such)
 *   3. Finance check   → Final approval:  Company Owner, or a deputy the Company Owner named, and never the person who prepared it
 *   4. Approved        → Paid:            HR Officer (or Company Owner), after the bank payment
 */
export type PayrollActor = {
  role: string;
  userId: string;
  /** User ids the Company Owner allowed to give the final approval in their place. */
  deputies: string[];
  /** The user who prepared this run. */
  preparedById?: string | null;
  /** Whether the company has an active Finance Officer. */
  hasFinanceOfficer: boolean;
};

export type StepRule = { can: boolean; label: string; waiting: string; reason?: string; forFinance?: boolean };

const isHr = (role: string) => role === "hr" || role === "owner";

export function payrollStepRule(status: string, a: PayrollActor): StepRule {
  switch (status) {
    case "draft":
      return { can: isHr(a.role), label: "Mark as HR checked", waiting: "Waiting for the HR Officer to check it." };
    case "hr_checked":
      if (a.hasFinanceOfficer) return { can: a.role === "finance", label: "Confirm Finance check", waiting: "Waiting for the Finance Officer to check it." };
      return { can: isHr(a.role), label: "Confirm Finance check", waiting: "Waiting for the Finance check.", forFinance: isHr(a.role) };
    case "finance_checked": {
      const allowed = a.role === "owner" || a.deputies.includes(a.userId);
      const preparer = !!a.preparedById && a.preparedById === a.userId;
      return {
        can: allowed && !preparer, label: "Give final approval", waiting: "Waiting for the Company Owner’s final approval.",
        reason: allowed && preparer ? "You prepared this payroll, so someone else must give the final approval: the Company Owner or a deputy." : undefined,
      };
    }
    case "owner_approved":
      return { can: isHr(a.role), label: "Mark as paid", waiting: "Approved. Waiting for the HR Officer to pay it and mark it paid." };
    default:
      return { can: false, label: "", waiting: "" };
  }
}

/** Who may send a run back to be prepared again: the HR Officer or Company Owner, and whoever is due to act on it now. */
export function canSendBackPayroll(status: string, a: PayrollActor) {
  if (status === "draft" || status === "paid") return false;
  return isHr(a.role) || payrollStepRule(status, a).can;
}

/** Which runs wait for this person (for their Approvals inbox and the count beside it). */
export const WAITING_STEPS = ["draft", "hr_checked", "finance_checked", "owner_approved"] as const;
export function payrollStatusesFor(a: PayrollActor): Array<(typeof WAITING_STEPS)[number]> {
  return WAITING_STEPS.filter((s) => payrollStepRule(s, { ...a, preparedById: null }).can);
}
