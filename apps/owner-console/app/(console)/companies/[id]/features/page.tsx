import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ToggleRight } from "lucide-react";
import { Company } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { FEATURES, featureOn } from "@/lib/company";
import { idOrNull } from "@/lib/data";
import { requireArea } from "@/lib/session";
import { CompanyDetail } from "../view";
import { saveFeatures } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Edit features" };

export default async function FeaturesPage({ params }: PageProps<"/companies/[id]/features">) {
  const ctx = await requireArea("companiesEdit");
  const { id } = await params;
  const c = await Company.findOne({ _id: idOrNull(id), isGlomac: { $ne: true } }).lean();
  if (!c) notFound();
  return (
    <>
      <CompanyDetail ctx={ctx} id={id} />
      <Dialog title="Features" sub={c.name} icon={ToggleRight} close={`/companies/${id}`}
        footer={<><LinkBtn href={`/companies/${id}`}>Cancel</LinkBtn><Submit form="feat-f">Save features</Submit></>}>
        <form id="feat-f" action={saveFeatures} className="flex flex-col">
          <input type="hidden" name="id" value={id} />
          {FEATURES.map((f) => (
            <label key={f.key} className="flex cursor-pointer items-center justify-between gap-4 border-t border-[#eef0f3] py-3 first:border-t-0">
              <span><b className="block text-sm font-semibold">{f.label}</b>{f.always ? <span className="text-[12.5px] text-muted">Always on</span> : f.addOn ? <span className="text-[12.5px] text-muted">Paid add-on</span> : null}</span>
              <input type="checkbox" name="f" value={f.key} defaultChecked={featureOn(c, f)} disabled={f.always} className="size-5 accent-teal" />
            </label>
          ))}
        </form>
      </Dialog>
    </>
  );
}
