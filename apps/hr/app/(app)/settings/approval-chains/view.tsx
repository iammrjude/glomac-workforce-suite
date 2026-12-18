// apps/hr/app/(app)/settings/approval-chains/view.tsx
import { ArrowRight } from "lucide-react";
import { User } from "@workforce/db";
import { Submit } from "@/components/client";
import { Card, Note, PageHead } from "@/components/ui";
import type { Ctx } from "@/lib/session";
import { saveDeputies } from "../actions";

/** Who approves what. These steps are fixed in this version (fully custom chains are planned for later). */
const STEPS: Array<[string, string, string[]]> = [
  ["Leave", "Time off requests", ["Staff Member asks", "Line Manager decides (or the HR Officer or Company Owner)"]],
  ["Timesheets", "Weekly hours from clock-ins", ["Built from clock-ins", "Line Manager approves (or the HR Officer or Company Owner)"]],
  ["Payroll", "Each month’s pay", ["HR Officer prepares and checks", "Finance Officer checks (or the HR Officer if there is none)", "Company Owner or a deputy gives the final approval", "HR Officer pays and marks it paid"]],
  ["Job posts", "New roles on the careers page", ["HR Officer writes the post", "Company Owner approves it"]],
  ["Offer letters", "Offers to Job Applicants", ["HR Officer creates the offer", "Company Owner approves and sends it"]],
];

/** L3: approval steps, and the Company Owner's payroll deputies. */
export async function Chains({ ctx }: { ctx: Ctx }) {
  const people = await User.find({ companyId: ctx.company._id, status: "active", role: { $in: ["manager", "hr", "finance"] } }).select("name role").sort({ name: 1 }).lean();
  const chosen = (ctx.company.payrollDeputies ?? []).map(String);
  const isOwner = ctx.role === "owner";
  const label = (r: string) => ({ manager: "Line Manager", hr: "HR Officer", finance: "Finance Officer" })[r] ?? r;
  return (
    <>
      <PageHead title="Approval steps" sub="Who approves what, in order" crumbs={[{ label: "Settings" }]} />
      <div className="grid gap-4 md:grid-cols-2">
        {STEPS.map(([t, d, steps]) => (
          <Card key={t} title={t} sub={d}>
            <ol className="flex flex-col gap-2 text-[13.5px]">{steps.map((s, i) => <li key={i} className="flex items-start gap-2"><span className="grid size-6 flex-none place-items-center rounded-full bg-navy-50 text-[12px] font-bold text-navy-700">{i + 1}</span><span className="pt-0.5">{s}</span>{i < steps.length - 1 ? <ArrowRight size={14} className="mt-1 hidden flex-none text-muted" aria-hidden /> : null}</li>)}</ol>
          </Card>
        ))}
        <Card title="Payroll deputies" sub="People who can give the final payroll approval in the Company Owner’s place">
          <p className="text-[13.5px] text-muted">Useful when the Company Owner travels. Choose up to two. The person who prepared a payroll can never give its final approval.</p>
          {isOwner ? (
            <form action={saveDeputies} className="mt-4 flex flex-col gap-3">
              {[0, 1].map((i) => (
                <div key={i} className="field"><label htmlFor={`dep${i}`}>Deputy {i + 1}</label>
                  <select id={`dep${i}`} name="deputy" className="inp" defaultValue={chosen[i] ?? ""}>
                    <option value="">— none —</option>
                    {people.map((p) => <option key={String(p._id)} value={String(p._id)}>{p.name} · {label(p.role)}</option>)}
                  </select>
                </div>
              ))}
              <Submit className="self-start">Save deputies</Submit>
            </form>
          ) : (
            <p className="mt-3 text-[14px]">{chosen.length ? people.filter((p) => chosen.includes(String(p._id))).map((p) => p.name).join(", ") : "None. Only the Company Owner gives the final approval."}<br /><span className="text-[12.5px] text-muted">Only the Company Owner can change this.</span></p>
          )}
        </Card>
      </div>
      <Note>These steps are the same for every company in this version. Fully custom approval steps are planned for a later release.</Note>
    </>
  );
}
