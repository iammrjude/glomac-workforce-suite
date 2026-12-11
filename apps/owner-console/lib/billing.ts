import "server-only";
import { Company, Invoice, Licence, platformEvent, platformSettings, User } from "@workforce/db";
import { DAY, daysLate, isOverdue, naira, total } from "./data";

/** Email isn't connected yet, so a reminder is recorded and written to the server log. */
export async function remind(inv: InstanceType<typeof Invoice>) {
  const owner = await User.findOne({ companyId: inv.companyId, role: "owner" }).select("email name").lean();
  inv.remindersSent.push(new Date());
  await inv.save();
  console.info(`[email:reminder] to ${owner?.email ?? "(no owner email)"} · ${inv.number} · ${naira(total(inv))}`);
}

/**
 * The daily billing run (called by the cron route):
 * marks invoices overdue, records reminders on the reminder days, moves workspaces to read-only or suspended
 * when invoices stay unpaid, makes workspaces read-only when a trial ends unpaid, and expires licence keys. Safe to run more than once a day.
 */
export async function billingRun(now = Date.now()) {
  const s = await platformSettings();
  const b = s.billing!;
  const roAfter = b.readOnlyAfterDays ?? 30, susAfter = b.suspendAfterDays ?? 60;
  const out = { overdue: 0, reminders: 0, readOnly: 0, suspended: 0, trialsEnded: 0, keysExpired: 0 };

  const unpaid = await Invoice.find({ status: { $ne: "paid" }, void: { $ne: true } });
  const worst = new Map<string, number>();
  for (const inv of unpaid) {
    if (!isOverdue(inv, now)) continue;
    if (inv.status !== "overdue") { inv.status = "overdue"; await inv.save(); out.overdue++; }
    const late = daysLate(inv, now);
    const id = String(inv.companyId);
    worst.set(id, Math.max(worst.get(id) ?? 0, late));
    if (b.autoReminders !== false) {
      // One reminder per reminder day that has passed and not been covered yet
      const due = (b.reminderDays ?? []).filter((d) => late >= d).length;
      if (inv.remindersSent.length < due && !inv.remindersSent.some((d) => now - new Date(d as unknown as Date).getTime() < DAY)) { await remind(inv); out.reminders++; }
    }
  }

  for (const [id, late] of worst) {
    const c = await Company.findById(id);
    if (!c || c.isGlomac) continue;
    if (c.lockPausedUntil && c.lockPausedUntil.getTime() > now) continue;
    if (late >= susAfter && c.status !== "suspended") {
      c.status = "suspended"; await c.save(); out.suspended++;
      await platformEvent("company", `${c.name} suspended: invoice ${late} days overdue`, c._id, "Billing run");
    } else if (late >= roAfter && late < susAfter && c.status !== "read_only" && c.status !== "suspended") {
      c.status = "read_only"; await c.save(); out.readOnly++;
      await platformEvent("company", `${c.name} moved to read-only: invoice ${late} days overdue`, c._id, "Billing run");
    }
  }

  const trials = await Company.find({ status: "trial", trialEndsAt: { $lt: new Date(now) }, isGlomac: { $ne: true } });
  for (const c of trials) {
    // A trial that ends unpaid becomes read-only (nothing is deleted) until they pay for a plan
    c.status = "read_only"; await c.save(); out.trialsEnded++;
    await platformEvent("trial", `${c.name}’s trial ended unpaid; the workspace is read-only`, c._id, "Billing run");
  }

  const keys = await Licence.updateMany({ status: { $in: ["active", "trial"] }, expiresAt: { $lt: new Date(now) } }, { $set: { status: "expired" } });
  out.keysExpired = keys.modifiedCount;
  return out;
}
