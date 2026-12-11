import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { platformSettings } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireArea } from "@/lib/session";
import { Settings } from "../../view";
import { saveLegal } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Website and legal" };

export default async function LegalPage({ params }: PageProps<"/settings/legal/[doc]">) {
  const ctx = await requireArea("settings");
  const { doc } = await params;
  const s = await platformSettings();
  const l = (s.legal ?? []).find((x) => x.key === doc);
  if (!l && doc !== "status") notFound();
  return (
    <>
      <Settings ctx={ctx} />
      <Dialog title={l ? l.name ?? "Document" : "Status page"} sub={l ? "Bump the version when the text changes, so clients can see it was updated" : "Where clients check if Workforce Suite is up"} icon={FileText} close="/settings"
        footer={<><LinkBtn href="/settings">Cancel</LinkBtn><Submit form="lg">Save</Submit></>}>
        <form id="lg" action={saveLegal} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="doc" value={doc} />
          {l ? <div className="field"><label htmlFor="version">Version</label><input id="version" name="version" defaultValue={l.version ?? ""} maxLength={20} className="inp" /></div> : null}
          <div className={l ? "field" : "field sm:col-span-2"}><label htmlFor="url">{l ? "Link" : "Status page link"}</label><input id="url" name="url" defaultValue={l ? l.url ?? "" : s.statusPage ?? ""} placeholder={l ? "/terms" : "https://status.workforcesuite.app"} maxLength={200} className="inp" /><span className="hint">{l ? "A path on the website, or a full https:// link" : "A full https:// link"}</span></div>
        </form>
      </Dialog>
    </>
  );
}
