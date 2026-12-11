import type { Metadata } from "next";
import { UserPlus } from "lucide-react";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireArea } from "@/lib/session";
import { ROLE_TEXT, Settings } from "../../view";
import { inviteMember } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Invite to the console" };

export default async function InviteMemberPage() {
  const ctx = await requireArea("settings");
  return (
    <>
      <Settings ctx={ctx} />
      <Dialog title="Invite to the owner console" sub="You get a link to send them; it works for 7 days" icon={UserPlus} close="/settings" footer={<><LinkBtn href="/settings">Cancel</LinkBtn><Submit form="inv" pending="Inviting…">Make invitation</Submit></>}>
        <form id="inv" action={inviteMember} className="grid gap-4 sm:grid-cols-2">
          <div className="field"><label htmlFor="name">Name</label><input id="name" name="name" required maxLength={80} className="inp" /></div>
          <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required maxLength={120} className="inp" /></div>
          <fieldset className="sm:col-span-2"><legend className="mb-2 text-[13px] font-semibold">What they can do</legend>
            <div className="flex flex-col gap-2">{(["sales", "support", "owner"] as const).map((r) => (
              <label key={r} className="flex items-start gap-2.5 rounded-xl border border-line px-3.5 py-3 text-sm has-checked:border-teal has-checked:bg-teal-50">
                <input type="radio" name="consoleRole" value={r} defaultChecked={r === "sales"} className="mt-0.5 size-4 accent-teal" />
                <span><b className="block font-semibold capitalize">{r}</b><span className="text-muted">{ROLE_TEXT[r]}</span></span>
              </label>
            ))}</div>
          </fieldset>
        </form>
      </Dialog>
    </>
  );
}
