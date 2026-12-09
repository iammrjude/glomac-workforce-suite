import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { Employee, STAFF_TYPES } from "@workforce/db";
import { Badge, Card, PageHead, Table } from "@/components/ui";
import { STAFF_TONE, staffLabel } from "@/lib/data";
import { balances } from "@/lib/leave";
import { HALF_SEAT } from "@/lib/metrics";
import type { Ctx } from "@/lib/session";

/** How payroll treats each staff type (from the payroll calculator in packages/db). */
export const RULES: Record<string, { pension: boolean; paye: boolean; nhf: boolean; note: string }> = {
  full_time: { pension: true, paye: true, nhf: true, note: "Pension 8% + employer 10%, NHF 2.5%, PAYE with rent relief" },
  contract: { pension: true, paye: true, nhf: true, note: "Same as full-time while the contract runs" },
  part_time: { pension: true, paye: true, nhf: true, note: "Same deductions on what they earn" },
  casual: { pension: false, paye: true, nhf: false, note: "PAYE only; nothing for minimum wage or less" },
  intern: { pension: false, paye: true, nhf: false, note: "Stipend; PAYE only, usually nil" },
  nysc: { pension: false, paye: true, nhf: false, note: "Company allowance on top of the federal allowance" },
  apprentice: { pension: false, paye: true, nhf: false, note: "PAYE only" },
  consultant: { pension: false, paye: false, nhf: false, note: "5% withholding tax instead of PAYE" },
};

/** L3: staff types. */
export async function StaffTypes({ ctx }: { ctx: Ctx }) {
  const counts = new Map((await Employee.aggregate<{ _id: string; n: number }>([{ $match: { companyId: ctx.company._id, status: { $ne: "exited" } } }, { $group: { _id: "$staffType", n: { $sum: 1 } } }])).map((c) => [c._id, c.n]));
  const yes = (b: boolean) => (b ? <Check size={16} className="text-teal" aria-label="Yes" /> : <Minus size={16} className="text-[#c3cad5]" aria-label="No" />);
  return (
    <>
      <PageHead title="Staff types" sub="How each kind of worker is paid, taxed, counted and given leave" crumbs={[{ label: "Settings" }]} actions={<Link href="/settings/approval-chains" className="btn bs">Approval chains</Link>} />
      <Card pad={false}>
        <Table
          caption="Staff types"
          cols={[{ label: "Type" }, { label: "People", num: true }, { label: "Billing" }, { label: "Pension", hide: "md" }, { label: "PAYE", hide: "md" }, { label: "NHF", hide: "md" }, { label: "Annual leave" }, { label: "" }]}
          rows={STAFF_TYPES.map((t) => {
            const r = RULES[t]!;
            const days = balances(ctx.company, { staffType: t, leaveTaken: {} } as never).find((b) => b.key === "annual")?.days ?? 0;
            return { key: t, href: `/settings/staff-types/${t}`, cells: [<span key="t"><Badge tone={STAFF_TONE[t]}>{staffLabel(t)}</Badge><span className="mt-1 block text-[12px] text-muted">{r.note}</span></span>, counts.get(t) ?? 0, HALF_SEAT.includes(t) ? "½ seat" : "1 seat", yes(r.pension), yes(r.paye), yes(r.nhf), `${days} days`, null], phone: { title: staffLabel(t), sub: `${counts.get(t) ?? 0} people · ${days} days leave · ${HALF_SEAT.includes(t) ? "½ seat" : "1 seat"}` } };
          })}
        />
      </Card>
      <p className="text-[12.5px] text-muted">Tax and deduction rules follow the Nigeria Tax Act 2025, the Pension Reform Act 2014 and the NHF Act. Ask your accountant before changing how anyone is paid.</p>
    </>
  );
}
