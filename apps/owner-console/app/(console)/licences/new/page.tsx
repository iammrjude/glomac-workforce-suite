import type { Metadata } from "next";
import { connection } from "next/server";
import { KeyRound } from "lucide-react";
import { Company, Plan } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { DAY, nowMs } from "@/lib/data";
import { requireArea } from "@/lib/session";
import { Licences } from "../view";
import { issueLicence } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Issue licence" };

export default async function IssueLicencePage({ searchParams }: PageProps<"/licences/new">) {
  const ctx = await requireArea("licences");
  await connection();
  const sp = await searchParams;
  const [companies, plans] = await Promise.all([
    Company.find({ isGlomac: { $ne: true } }).select("name planKey").sort({ name: 1 }).lean(),
    Plan.find({ active: true }).sort({ minPeople: 1 }).select("key name maxPeople").lean(),
  ]);
  const pick = typeof sp.company === "string" ? sp.company : "";
  const inAYear = new Date(nowMs() + 365 * DAY).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  return (
    <>
      <Licences ctx={ctx} />
      <Dialog title="Issue licence" sub="The key is shown once it is made; send it to the client’s IT contact" icon={KeyRound} close="/licences"
        footer={<><LinkBtn href="/licences">Cancel</LinkBtn><Submit form="lic" pending="Issuing…">Issue key</Submit></>}>
        <form id="lic" action={issueLicence} className="grid gap-4 sm:grid-cols-2">
          <div className="field sm:col-span-2"><label htmlFor="companyId">Company</label>
            <select id="companyId" name="companyId" required defaultValue={pick} className="inp"><option value="" disabled>Choose a company</option>{companies.map((c) => <option key={String(c._id)} value={String(c._id)}>{c.name}</option>)}</select></div>
          <div className="field"><label htmlFor="planKey">Plan</label><select id="planKey" name="planKey" defaultValue="medium" className="inp">{plans.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}</select></div>
          <div className="field"><label htmlFor="kind">Key type</label><select id="kind" name="kind" className="inp"><option value="paid">Paid</option><option value="trial">Trial</option></select></div>
          <fieldset className="sm:col-span-2"><legend className="mb-2 text-[13px] font-semibold">Hosting</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <label className="flex items-center gap-2 text-sm"><input type="radio" name="hosting" value="cloud" defaultChecked className="size-4 accent-teal" />Cloud (we host it)</label>
              <label className="flex items-center gap-2 text-sm"><input type="radio" name="hosting" value="self" className="size-4 accent-teal" />Self-hosted on their servers</label>
            </div>
          </fieldset>
          <div className="field"><label htmlFor="seats">Seats</label><input id="seats" name="seats" inputMode="numeric" required defaultValue={150} className="inp" /></div>
          <div className="field"><label htmlFor="servers">Servers (self-hosted only)</label><input id="servers" name="servers" inputMode="numeric" defaultValue={1} className="inp" /></div>
          <div className="field sm:col-span-2"><label htmlFor="expiresAt">Expires</label><input id="expiresAt" name="expiresAt" type="date" required defaultValue={inAYear} className="inp" /></div>
        </form>
      </Dialog>
    </>
  );
}
