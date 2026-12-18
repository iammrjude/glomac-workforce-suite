// apps/hr/app/(app)/payroll/actions.ts
"use server";

import { advancePayrollRun, PayrollRun, preparePayrollRun } from "@workforce/db";
import { date, done, fail, log, mutCtx, str } from "@/lib/actions";
import { idOrNull } from "@/lib/data";
import { queuePayslips } from "@/lib/emails";

/** M6: prepare (or re-prepare) a payroll run from everyone's current pay. */
export async function prepareRun(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const period = str(fd, "period");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) fail("/payroll/new", "Choose a pay period.");
  try {
    const run = await preparePayrollRun(ctx.company._id, period, ctx.user.name);
    const payDate = date(fd, "payDate");
    /* Whoever prepares it can never give its final approval. */
    await PayrollRun.updateOne({ _id: run._id }, { $set: { preparedById: ctx.user._id, ...(payDate ? { payDate } : {}) } });
    done(`/payroll/${period}`, `Payroll prepared for ${run.headcount} people. Check it, then send it for approval.`);
  } catch (e) {
    if (e instanceof Error && !("digest" in e)) fail("/payroll/new", e.message);
    throw e;
  }
}

/** N1: the bank has paid: lock the run and release payslips. */
export async function markPaid(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "run"));
  const run = id ? await PayrollRun.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!run) fail("/payroll", "That payroll run wasn’t found.");
  const ref = str(fd, "bankRef").slice(0, 60);
  if (!ref) fail(`/payroll/${run.period}`, "Enter the bank reference so the payment can be traced.");
  if (run.status !== "owner_approved") fail(`/payroll/${run.period}`, "Only a fully approved run can be marked as paid.");
  await advancePayrollRun(ctx.company._id, String(run._id), ctx.user.name);
  await PayrollRun.updateOne({ _id: run._id }, { $set: { bankRef: ref, paidAt: new Date() } });
  const emailed = await queuePayslips(ctx.company, { _id: run._id, period: run.period, payDate: run.payDate, paidAt: new Date() });
  await log(ctx, "Marked payroll as paid", `${run.period} · ${ref}`);
  done(`/payroll/${run.period}`, `Payroll marked as paid. Payslips are now in each person’s app${emailed ? `, and ${emailed} payslip email${emailed === 1 ? " is" : "s are"} on the way` : ""}.`);
}

/** N2: record that a statutory remittance was filed. */
export async function markFiled(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "run"));
  const key = str(fd, "key");
  const run = id ? await PayrollRun.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!run || !["paye", "pension", "nhf", "nsitf"].includes(key)) fail("/payroll", "That remittance wasn’t found.");
  if (!run.remittances.some((r) => r.key === key)) run.remittances.push({ key, filedAt: new Date(), by: ctx.user.name, ref: str(fd, "ref").slice(0, 60) });
  await run.save();
  await log(ctx, "Filed remittance", `${run.period} · ${key}`);
  done(`/payroll/${run.period}`, "Remittance marked as filed.");
}
