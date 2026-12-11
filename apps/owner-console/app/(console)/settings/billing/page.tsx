import type { Metadata } from "next";
import { Receipt } from "lucide-react";
import { platformSettings } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireArea } from "@/lib/session";
import { Settings } from "../view";
import { saveBilling } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Billing rules" };

export default async function BillingRulesPage() {
  const ctx = await requireArea("settings");
  const b = (await platformSettings()).billing!;
  return (
    <>
      <Settings ctx={ctx} />
      <Dialog title="Billing rules" sub="Apply to invoices from now on" icon={Receipt} close="/settings" footer={<><LinkBtn href="/settings">Cancel</LinkBtn><Submit form="bill">Save rules</Submit></>}>
        <form id="bill" action={saveBilling} className="grid gap-4 sm:grid-cols-2">
          <div className="field"><label htmlFor="vatPercent">VAT on invoices (%)</label><input id="vatPercent" name="vatPercent" inputMode="decimal" defaultValue={b.vatPercent ?? 7.5} className="inp" /></div>
          <div className="field"><label htmlFor="terms">Payment terms</label><input id="terms" name="terms" defaultValue={b.terms ?? "Due on issue"} className="inp" /></div>
          <div className="field"><label htmlFor="readOnlyAfterDays">Read-only after (days overdue)</label><input id="readOnlyAfterDays" name="readOnlyAfterDays" inputMode="numeric" defaultValue={b.readOnlyAfterDays ?? 30} className="inp" /></div>
          <div className="field"><label htmlFor="suspendAfterDays">Suspend after (days overdue)</label><input id="suspendAfterDays" name="suspendAfterDays" inputMode="numeric" defaultValue={b.suspendAfterDays ?? 60} className="inp" /></div>
          <div className="field"><label htmlFor="reminderDays">Reminder days</label><input id="reminderDays" name="reminderDays" defaultValue={(b.reminderDays ?? [3, 7, 14]).join(", ")} className="inp" /><span className="hint">Days after the due date, for example 3, 7, 14</span></div>
          <div className="field"><label htmlFor="cardFee">Card fee (shown to staff)</label><input id="cardFee" name="cardFee" defaultValue={b.cardFee ?? ""} className="inp" /></div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="autoReminders" defaultChecked={b.autoReminders !== false} className="size-4 accent-teal" />Send reminders automatically</label>
        </form>
      </Dialog>
    </>
  );
}
