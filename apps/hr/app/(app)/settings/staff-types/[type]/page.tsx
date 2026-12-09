import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { STAFF_TYPES } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { staffLabel } from "@/lib/data";
import { balances } from "@/lib/leave";
import { HALF_SEAT } from "@/lib/metrics";
import { requireRole } from "@/lib/session";
import { RULES, StaffTypes } from "../view";
import { saveStaffType } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Edit staff type" };

/** M9: edit one staff type. */
export default async function StaffTypePage({ params }: PageProps<"/settings/staff-types/[type]">) {
  const ctx = await requireRole(["owner", "hr"]);
  const { type } = await params;
  if (!(STAFF_TYPES as readonly string[]).includes(type)) notFound();
  const days = balances(ctx.company, { staffType: type, leaveTaken: {} } as never).find((b) => b.key === "annual")?.days ?? 0;
  const r = RULES[type]!;
  return (
    <>
      <StaffTypes ctx={ctx} />
      <Dialog drawer title={staffLabel(type)} sub="Staff type" close="/settings/staff-types" width={520} footer={<><LinkBtn href="/settings/staff-types">Cancel</LinkBtn><Submit form="st">Save</Submit></>}>
        <form id="st" action={saveStaffType} className="flex flex-col gap-4">
          <input type="hidden" name="type" value={type} />
          <div className="field"><label htmlFor="annual">Annual leave (working days a year)</label><input id="annual" name="annual" type="number" min={0} max={60} className="inp" defaultValue={days} /></div>
          <dl className="kv"><div><dt>Counts as</dt><dd>{HALF_SEAT.includes(type) ? "½ seat on your plan" : "1 seat on your plan"}</dd></div><div><dt>Pension</dt><dd>{r.pension ? "8% employee + 10% employer" : "Not deducted"}</dd></div><div><dt>PAYE</dt><dd>{r.paye ? "Yes" : "No (withholding tax 5%)"}</dd></div><div><dt>NHF</dt><dd>{r.nhf ? "2.5% of basic" : "Not deducted"}</dd></div></dl>
          <p className="text-[13px] text-muted">{r.note}. These deduction rules come from Nigerian law, so they can’t be switched off here.</p>
        </form>
      </Dialog>
    </>
  );
}
