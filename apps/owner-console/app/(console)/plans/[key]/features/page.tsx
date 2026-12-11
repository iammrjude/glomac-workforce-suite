import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Plan } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireArea } from "@/lib/session";
import { Plans } from "../../view";
import { savePlanFeatures } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Edit plan" };

export default async function PlanFeaturesPage({ params }: PageProps<"/plans/[key]/features">) {
  const ctx = await requireArea("plans");
  const { key } = await params;
  const p = await Plan.findOne({ key }).lean();
  if (!p) notFound();
  return (
    <>
      <Plans ctx={ctx} />
      <Dialog title={`${p.name} plan`} sub="What the plan includes, as shown on the pricing page" icon={Pencil} close="/plans"
        footer={<><LinkBtn href="/plans">Cancel</LinkBtn><Submit form="pf">Save</Submit></>}>
        <form id="pf" action={savePlanFeatures} className="grid gap-4 sm:grid-cols-3">
          <input type="hidden" name="key" value={p.key} />
          <div className="field sm:col-span-3"><label htmlFor="features">Features, one per line</label><textarea id="features" name="features" rows={6} className="inp" defaultValue={p.features.join("\n")} /></div>
          <div className="field"><label htmlFor="minPeople">From (people)</label><input id="minPeople" name="minPeople" inputMode="numeric" defaultValue={p.minPeople} className="inp" /></div>
          <div className="field"><label htmlFor="maxPeople">Up to (people)</label><input id="maxPeople" name="maxPeople" inputMode="numeric" defaultValue={p.maxPeople} className="inp" /></div>
          <div className="field"><label htmlFor="storageGB">Storage (GB)</label><input id="storageGB" name="storageGB" inputMode="numeric" defaultValue={p.storageGB ?? 10} className="inp" /></div>
        </form>
      </Dialog>
    </>
  );
}
