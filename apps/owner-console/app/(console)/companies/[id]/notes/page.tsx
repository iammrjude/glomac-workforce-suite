import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StickyNote } from "lucide-react";
import { Company } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { idOrNull } from "@/lib/data";
import { requireArea } from "@/lib/session";
import { CompanyDetail } from "../view";
import { addNote } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Add note" };

export default async function NotesPage({ params }: PageProps<"/companies/[id]/notes">) {
  const ctx = await requireArea("companies");
  const { id } = await params;
  const c = await Company.findOne({ _id: idOrNull(id), isGlomac: { $ne: true } }).select("name").lean();
  if (!c) notFound();
  return (
    <>
      <CompanyDetail ctx={ctx} id={id} />
      <Dialog title="Add a note" sub={`${c.name} · only the Glomac team sees notes`} icon={StickyNote} close={`/companies/${id}`}
        footer={<><LinkBtn href={`/companies/${id}`}>Cancel</LinkBtn><Submit form="note-f">Add note</Submit></>}>
        <form id="note-f" action={addNote} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={id} />
          <div className="field"><label htmlFor="text">Note</label><textarea id="text" name="text" rows={4} maxLength={500} required className="inp" /></div>
          <div className="field"><label htmlFor="team">Team</label><select id="team" name="team" className="inp" defaultValue={ctx.role === "support" ? "Support" : "Sales"}>{["Sales", "Success", "Support", "Billing"].map((t) => <option key={t}>{t}</option>)}</select></div>
        </form>
      </Dialog>
    </>
  );
}
