// apps/owner-console/app/(console)/companies/new/page.tsx
import type { Metadata } from "next";
import { Building2 } from "lucide-react";
import { Plan } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { naira } from "@/lib/data";
import { requireArea } from "@/lib/session";
import { Companies } from "../view";
import { addCompany } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Add company" };

const STATES = ["Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"];

/** Add a client company and invite its owner. */
export default async function NewCompanyPage({ searchParams }: PageProps<"/companies/new">) {
  const ctx = await requireArea("companiesEdit");
  const plans = await Plan.find({ active: true }).sort({ minPeople: 1 }).lean();
  return (
    <>
      <Companies ctx={ctx} q={await searchParams} />
      <Dialog title="Add a company" sub="Creates their workspace and an invitation for the owner to set a password" icon={Building2} close="/companies" width={620}
        footer={<><LinkBtn href="/companies">Cancel</LinkBtn><Submit form="add-co" pending="Adding…">Add company</Submit></>}>
        <form id="add-co" action={addCompany} className="grid gap-4 sm:grid-cols-2">
          <div className="field sm:col-span-2"><label htmlFor="name">Company name</label><input id="name" name="name" required className="inp" autoComplete="organization" /></div>
          <div className="field"><label htmlFor="owner">Owner’s full name</label><input id="owner" name="owner" required className="inp" autoComplete="name" /></div>
          <div className="field"><label htmlFor="email">Owner’s email</label><input id="email" name="email" type="email" required className="inp" autoComplete="email" /></div>
          <div className="field"><label htmlFor="phone">Phone</label><input id="phone" name="phone" type="tel" className="inp" autoComplete="tel" /></div>
          <div className="field"><label htmlFor="state">State</label><select id="state" name="state" className="inp" defaultValue="Lagos">{STATES.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="field"><label htmlFor="industry">Industry</label><input id="industry" name="industry" className="inp" placeholder="e.g. Manufacturing" /></div>
          <div className="field"><label htmlFor="plan">Plan</label><select id="plan" name="plan" className="inp" defaultValue="small">{plans.map((p) => <option key={p.key} value={p.key}>{p.name} · {p.priceMonthly ? `${naira(p.priceMonthly)}/month` : p.key === "free" ? "free" : "custom price"}</option>)}</select></div>
          <div className="field"><label htmlFor="billing">Billing</label><select id="billing" name="billing" className="inp"><option value="monthly">Monthly</option><option value="yearly">Yearly (10 months’ price for 12)</option></select></div>
          <div className="field"><label htmlFor="price">Enterprise price per month (₦)</label><input id="price" name="price" inputMode="numeric" className="inp" placeholder="Only for Enterprise" /></div>
          <fieldset className="sm:col-span-2"><legend className="mb-2 text-[13px] font-semibold">Start with</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-line p-3 has-checked:border-teal has-checked:bg-teal-50"><input type="radio" name="start" value="trial" defaultChecked className="mt-1 accent-teal" /><span><b className="block text-sm">Free trial</b><span className="text-[12.5px] text-muted">No invoice until the trial ends</span></span></label>
              <label className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-line p-3 has-checked:border-teal has-checked:bg-teal-50"><input type="radio" name="start" value="active" className="mt-1 accent-teal" /><span><b className="block text-sm">Paying client</b><span className="text-[12.5px] text-muted">Invoiced from the 1st of next month</span></span></label>
            </div>
          </fieldset>
          <p className="text-[12.5px] text-muted sm:col-span-2">Signed in as {ctx.user.name}. We’ll email the owner a link to set their password. It’s also on the next page if you need to send it yourself.</p>
        </form>
      </Dialog>
    </>
  );
}
