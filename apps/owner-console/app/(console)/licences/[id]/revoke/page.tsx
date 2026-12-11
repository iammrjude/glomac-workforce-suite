import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Company, Licence } from "@workforce/db";
import { ConfirmBox } from "@/components/dialog";
import { Submit } from "@/components/client";
import { idOrNull } from "@/lib/data";
import { requireArea } from "@/lib/session";
import { Licences } from "../../view";
import { revokeLicence } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Revoke licence key" };

export default async function RevokePage({ params }: PageProps<"/licences/[id]/revoke">) {
  const ctx = await requireArea("licences");
  const { id } = await params;
  const l = await Licence.findById(idOrNull(id)).select("key companyId status").lean();
  if (!l || l.status === "revoked") notFound();
  const c = await Company.findById(l.companyId).select("name").lean();
  return (
    <>
      <Licences ctx={ctx} />
      <ConfirmBox close={`/licences/${id}`} title={`Revoke ${l.key}?`} text={`${c?.name ?? "The company"}’s servers stop working at their next check-in. This can’t be undone; you would issue a new key instead.`}>
        <form action={revokeLicence} className="contents"><input type="hidden" name="id" value={id} /><Submit variant="danger" pending="Revoking…">Revoke key</Submit></form>
      </ConfirmBox>
    </>
  );
}
