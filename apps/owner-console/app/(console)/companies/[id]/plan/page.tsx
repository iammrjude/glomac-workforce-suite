import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Layers } from "lucide-react";
import { Company, Plan } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { idOrNull, naira } from "@/lib/data";
import { requireArea } from "@/lib/session";
import { CompanyDetail } from "../view";
import { changePlan } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Change plan" };

export default async function ChangePlanPage({ params }: PageProps<"/companies/[id]/plan">) {
  const ctx = await requireArea("companiesEdit");
  const { id } = await params;
  const c = await Company.findOne({ _id: idOrNull(id), isGlomac: { $ne: true } }).lean();
  if (!c) notFound();
  const plans = await Plan.find({ active: true }).sort({ minPeople: 1 }).lean();
  return (
    <>
      <CompanyDetail ctx={ctx} id={id} />
      <Dialog title="Change plan" sub={`${c.name} · applies from the next invoice`} icon={Layers} close={`/companies/${id}`}
        footer={<><LinkBtn href={`/companies/${id}`}>Cancel</LinkBtn><Submit form="plan-f">Save plan</Submit></>}>
        <form id="plan-f" action={changePlan} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={id} />
          <fieldset><legend className="mb-2 text-[13px] font-semibold">Plan</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {plans.map((p) => (
                <label key={p.key} className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-line p-3 has-checked:border-teal has-checked:bg-teal-50">
                  <input type="radio" name="plan" value={p.key} defaultChecked={p.key === c.planKey} className="mt-1 accent-teal" />
                  <span><b className="block text-sm">{p.name}</b><span className="text-[12.5px] text-muted">{p.minPeople}–{p.maxPeople > 9999 ? "+" : p.maxPeople} people · {p.key === "enterprise" ? "custom price" : `${naira(p.priceMonthly)}/month`}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field"><label htmlFor="billing">Billing</label><select id="billing" name="billing" className="inp" defaultValue={c.billing ?? "monthly"}><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></div>
            <div className="field"><label htmlFor="price">Enterprise price per month (₦)</label><input id="price" name="price" inputMode="numeric" className="inp" defaultValue={c.customPrice ? String(c.customPrice) : ""} placeholder="Only for Enterprise" /></div>
          </div>
          {c.status === "trial" ? <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" name="endTrial" className="size-4 accent-teal" />End the free trial now and start billing</label> : null}
        </form>
      </Dialog>
    </>
  );
}
