// apps/hr/lib/payroll-actor.ts
import "server-only";
import { User, type PayrollActor } from "@workforce/db";
import type { Ctx } from "./session";

/** The signed-in person as the payroll rules see them (see packages/db/src/payroll-rules.ts). */
export async function payrollActor(ctx: Ctx, preparedById?: unknown): Promise<PayrollActor> {
  const hasFinanceOfficer = !!(await User.exists({ companyId: ctx.company._id, role: "finance", status: "active" }));
  return {
    role: ctx.role, userId: String(ctx.user._id), deputies: (ctx.company.payrollDeputies ?? []).map(String),
    preparedById: preparedById ? String(preparedById) : null, hasFinanceOfficer,
  };
}

/** Payroll pages: the Company Owner, HR Officer, Finance Officer, Auditor and the Company Owner's payroll deputies. */
export const canSeePayroll = (ctx: Ctx) =>
  ["owner", "hr", "finance", "auditor"].includes(ctx.role) || (ctx.company.payrollDeputies ?? []).map(String).includes(String(ctx.user._id));
