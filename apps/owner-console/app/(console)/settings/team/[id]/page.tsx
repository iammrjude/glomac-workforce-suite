import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UserCog } from "lucide-react";
import { User } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { CopyButton, Submit } from "@/components/client";
import { LinkBtn, Note } from "@/components/ui";
import { idOrNull } from "@/lib/data";
import { dmed } from "@/lib/time";
import { requireArea } from "@/lib/session";
import { consoleUrl } from "@/lib/data";
import { ROLE_TEXT, Settings } from "../../view";
import { newInviteLink, setMemberActive, updateMember } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Team member" };

export default async function MemberPage({ params }: PageProps<"/settings/team/[id]">) {
  const ctx = await requireArea("settings");
  const { id } = await params;
  const u = await User.findOne({ _id: idOrNull(id), role: "glomac_admin" }).select("name email consoleRole status inviteToken inviteExpires lastLoginAt").lean();
  if (!u) notFound();
  const self = String(u._id) === String(ctx.user._id);
  const link = u.status === "invited" && u.inviteToken ? `${consoleUrl()}/invite/${u.inviteToken}` : "";
  return (
    <>
      <Settings ctx={ctx} />
      <Dialog title={u.name} sub={`${u.email}${u.lastLoginAt ? ` · last signed in ${dmed(u.lastLoginAt)}` : ""}`} icon={UserCog} close="/settings"
        footer={<>
          {!self ? <form action={setMemberActive} className="sm:mr-auto"><input type="hidden" name="id" value={id} /><input type="hidden" name="on" value={u.status === "disabled" ? "1" : "0"} /><Submit variant={u.status === "disabled" ? "s" : "d"}>{u.status === "disabled" ? "Turn access back on" : "Turn off access"}</Submit></form> : null}
          <LinkBtn href="/settings">Close</LinkBtn>{u.status !== "disabled" ? <Submit form="mem">Save</Submit> : null}
        </>}>
        {link ? (
          <Note tone="teal" className="mb-4">
            <span className="block font-semibold">Invitation link (works until {dmed(u.inviteExpires)})</span>
            <span className="mt-1 block font-mono text-[12.5px] break-all">{link}</span>
            <span className="mt-2 flex flex-wrap gap-2"><CopyButton text={link} />
              <form action={newInviteLink}><input type="hidden" name="id" value={id} /><Submit variant="s" small pending="Making…">Make a new link</Submit></form></span>
            <span className="mt-2 block text-[12.5px]">No email is sent from here: send the link to {u.email} yourself.</span>
          </Note>
        ) : null}
        {u.status === "disabled" ? <p className="text-sm text-muted">Console access is turned off. They can’t sign in.</p> : (
          <form id="mem" action={updateMember} className="grid gap-4">
            <input type="hidden" name="id" value={id} />
            <div className="field"><label htmlFor="name">Name</label><input id="name" name="name" defaultValue={u.name} maxLength={80} className="inp" /></div>
            <div className="field"><label htmlFor="consoleRole">What they can do</label>
              <select id="consoleRole" name="consoleRole" defaultValue={u.consoleRole ?? "owner"} disabled={self} className="inp">{(["owner", "sales", "support"] as const).map((r) => <option key={r} value={r}>{r[0]!.toUpperCase() + r.slice(1)} — {ROLE_TEXT[r]}</option>)}</select>
              {self ? <><input type="hidden" name="consoleRole" value="owner" /><span className="hint">You can’t change your own access.</span></> : null}</div>
          </form>
        )}
      </Dialog>
    </>
  );
}
