import type { Metadata } from "next";
import { PackagePlus } from "lucide-react";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireArea } from "@/lib/session";
import { Plans } from "../view";
import { addAddOn } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "New add-on" };

export default async function AddOnPage() {
  const ctx = await requireArea("plans");
  return (
    <>
      <Plans ctx={ctx} />
      <Dialog title="New add-on" sub="An extra companies can buy on any plan" icon={PackagePlus} close="/plans" footer={<><LinkBtn href="/plans">Cancel</LinkBtn><Submit form="ao">Add</Submit></>}>
        <form id="ao" action={addAddOn} className="grid gap-4 sm:grid-cols-2">
          <div className="field sm:col-span-2"><label htmlFor="name">Name</label><input id="name" name="name" required maxLength={60} className="inp" /></div>
          <div className="field"><label htmlFor="price">Price (₦)</label><input id="price" name="price" inputMode="numeric" required className="inp" /></div>
          <div className="field"><label htmlFor="unit">Charged</label><select id="unit" name="unit" className="inp"><option value="month">Every month</option><option value="each">Each time</option></select></div>
        </form>
      </Dialog>
    </>
  );
}
