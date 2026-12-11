import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KeyRound, RefreshCw } from "lucide-react";
import { Company, Licence } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { CopyButton, Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { idOrNull } from "@/lib/data";
import { dmed } from "@/lib/time";
import { requireArea } from "@/lib/session";
import { Licences } from "../view";
import { renewLicence, updateLicence } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Manage licence key" };

export default async function ManageLicencePage({ params }: PageProps<"/licences/[id]">) {
  const ctx = await requireArea("licences");
  const { id } = await params;
  const l = await Licence.findById(idOrNull(id)).lean();
  if (!l) notFound();
  const c = await Company.findById(l.companyId).select("name").lean();
  const revoked = l.status === "revoked";
  const exp = l.expiresAt ? new Date(l.expiresAt).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }) : "";
  return (
    <>
      <Licences ctx={ctx} />
      <Dialog title={l.key} sub={`${c?.name ?? "Unknown company"} · issued by ${l.issuedBy || "Glomac"}${revoked ? " · revoked" : ""}`} icon={KeyRound} close="/licences"
        footer={<>{!revoked ? <LinkBtn variant="d" href={`/licences/${id}/revoke`} className="sm:mr-auto">Revoke key</LinkBtn> : null}<LinkBtn href="/licences">Close</LinkBtn>{!revoked ? <Submit form="lk">Save</Submit> : null}</>}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface px-4 py-3">
          <code className="font-mono text-sm font-bold break-all text-ink">{l.key}</code>
          <CopyButton text={l.key}>Copy key</CopyButton>
        </div>
        {revoked ? <p className="text-sm text-muted">This key no longer works. Issue a new key if the company needs one.</p> : (
          <>
            <form id="lk" action={updateLicence} className="grid gap-4 sm:grid-cols-3">
              <input type="hidden" name="id" value={id} />
              <div className="field"><label htmlFor="seats">Seats</label><input id="seats" name="seats" inputMode="numeric" defaultValue={l.seats ?? 0} className="inp" /></div>
              <div className="field"><label htmlFor="servers">Servers</label><input id="servers" name="servers" inputMode="numeric" defaultValue={l.servers ?? 0} disabled={l.hosting !== "self"} className="inp" /></div>
              <div className="field"><label htmlFor="expiresAt">Expires</label><input id="expiresAt" name="expiresAt" type="date" defaultValue={exp} className="inp" /></div>
            </form>
            <form action={renewLicence} className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
              <input type="hidden" name="id" value={id} />
              <p className="text-sm">Renews {dmed(l.expiresAt)}.{l.status === "trial" ? " Renewing turns this trial key into a paid key." : ""}</p>
              <Submit variant="s" small icon={<RefreshCw size={14} aria-hidden />} pending="Renewing…">Renew for a year</Submit>
            </form>
          </>
        )}
      </Dialog>
    </>
  );
}
