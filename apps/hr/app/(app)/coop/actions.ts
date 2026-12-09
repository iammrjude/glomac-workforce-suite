"use server";

import { CoopMember } from "@workforce/db";
import { bool, done, fail, log, mutCtx, num, str } from "@/lib/actions";

async function glomacStaff() {
  const ctx = await mutCtx();
  if (!ctx.company.isGlomac || !(ctx.company.modules ?? []).includes("coop")) fail("/dashboard", "The cooperative is only for Glomac staff.");
  if (!ctx.employee) fail("/coop", "Your account isn’t linked to a staff record. Ask HR.");
  return { ctx, emp: ctx.employee };
}

const rate = (fd: FormData) => { const r = str(fd, "rate") === "other" ? num(fd, "other") : num(fd, "rate"); return Math.round(r * 10) / 10; };

/** Opt in. Nothing is deducted unless the person agrees here. */
export async function joinCoop(fd: FormData) {
  const { ctx, emp } = await glomacStaff();
  const pct = rate(fd);
  if (pct < 1 || pct > 50) fail("/coop", "Choose between 1% and 50% of your salary.");
  if (!bool(fd, "agree") || !bool(fd, "rules")) fail("/coop", "Tick both boxes to join.");
  await CoopMember.updateOne({ companyId: ctx.company._id, employeeId: emp._id }, { $set: { percent: pct, status: "active" }, $setOnInsert: { joinedAt: new Date(), contributions: [] } }, { upsert: true });
  await log(ctx, "Joined the cooperative", `${emp.name} · ${pct}%`);
  done("/coop", `You’ve joined. ${pct}% of your salary will be set aside from the next payroll.`);
}

export async function changeRate(fd: FormData) {
  const { ctx, emp } = await glomacStaff();
  const pct = rate(fd);
  if (pct < 1 || pct > 50) fail("/coop?change=1", "Choose between 1% and 50% of your salary.");
  await CoopMember.updateOne({ companyId: ctx.company._id, employeeId: emp._id }, { $set: { percent: pct, status: "active" } });
  await log(ctx, "Changed cooperative rate", `${emp.name} · ${pct}%`);
  done("/coop", `Your rate is now ${pct}%. It applies from the next payroll.`);
}

export async function leaveCoop() {
  const { ctx, emp } = await glomacStaff();
  await CoopMember.updateOne({ companyId: ctx.company._id, employeeId: emp._id }, { $set: { status: "left" } });
  await log(ctx, "Left the cooperative", emp.name);
  done("/coop", "You’ve stopped your cooperative deductions. Your savings stay with the cooperative.");
}
