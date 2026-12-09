import type { Metadata } from "next";
import { Employee } from "@workforce/db";
import { Card, Note, PageHead, Table, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { naira, staffLabel } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { RULES } from "../staff-types/view";
import { setGross } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Salary structures" };

const SPLIT = [["Basic", 0.5], ["Housing", 0.25], ["Transport", 0.15], ["Other", 0.1]] as const;

/** L8: how each person's monthly gross is split. */
export default async function SalaryPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const staff = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).sort({ monthlyGross: -1 }).select("name jobTitle staffType monthlyGross").lean();
  const ded = (t?: string | null) => { const r = RULES[t ?? "full_time"]; if (!r) return "—"; return [r.pension && "Pension", r.nhf && "NHF", r.paye ? "PAYE" : "WHT 5%"].filter(Boolean).join(" · "); };
  const gross = (p: (typeof staff)[number]) => <form action={setGross} className="flex items-center gap-1.5 md:justify-end"><input type="hidden" name="id" value={String(p._id)} /><label><span className="sr-only">Monthly gross for {p.name}</span><input name="gross" type="number" min={0} step={500} className="inp h-9! w-32 text-right" defaultValue={p.monthlyGross ?? 0} /></label><Submit small variant="s">Save</Submit></form>;
  return (
    <>
      <PageHead title="Salary structures" sub="Monthly gross and how it is split" crumbs={[{ label: "Settings" }]} />
      <Note tone="teal">Pay is split Basic 50%, Housing 25%, Transport 15% and Other 10%. Pension is worked out on basic + housing + transport, and NHF on basic, as the law requires.</Note>
      <Card pad={false} title="Pay components">
        <Table
          caption="Salary structures"
          cols={[{ label: "Person" }, { label: "Type", hide: "md" }, ...SPLIT.map(([l]) => ({ label: l, num: true, hide: "lg" as const })), { label: "Monthly gross", num: true }, { label: "Deductions", hide: "md" }]}
          rows={staff.map((p) => ({
            key: String(p._id),
            cells: [<Who key="w" name={p.name} sub={p.jobTitle} href={`/people/${p._id}`} />, staffLabel(p.staffType), ...SPLIT.map(([, f]) => naira((p.monthlyGross ?? 0) * f)),
              gross(p),
              ded(p.staffType)],
            phone: { title: p.name, sub: `${staffLabel(p.staffType)} · ${ded(p.staffType)}`, meta: gross(p) },
          }))}
        />
      </Card>
    </>
  );
}
