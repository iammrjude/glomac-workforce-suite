import type { Metadata } from "next";
import { Employee, User } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { ROLE_INFO, Users } from "../view";
import { inviteUser } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Invite user" };

/** M8: invite someone to sign in. */
export default async function InvitePage() {
  const ctx = await requireRole(["owner", "hr"]);
  const linked = new Set((await User.find({ companyId: ctx.company._id }).select("employeeId").lean()).map((u) => String(u.employeeId)));
  const staff = (await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).sort({ name: 1 }).select("name email jobTitle").lean()).filter((s) => !linked.has(String(s._id)));
  return (
    <>
      <Users ctx={ctx} />
      <Dialog title="Invite a user" sub="They get a link to set a password. It lasts 7 days." close="/settings/users" footer={<><LinkBtn href="/settings/users">Cancel</LinkBtn><Submit form="inv">Create invitation</Submit></>}>
        <form id="inv" action={inviteUser} className="flex flex-col gap-4">
          <div className="field"><label htmlFor="employeeId">Staff record (optional)</label><select id="employeeId" name="employeeId" className="inp" defaultValue=""><option value="">Not linked to a staff record</option>{staff.map((s) => <option key={String(s._id)} value={String(s._id)}>{s.name}{s.jobTitle ? ` · ${s.jobTitle}` : ""}</option>)}</select><span className="hint">Link it so they see their own pay, leave and documents</span></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field"><label htmlFor="name">Full name</label><input id="name" name="name" className="inp" required autoComplete="off" /></div>
            <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" className="inp" required autoComplete="off" /></div>
          </div>
          <fieldset className="flex flex-col gap-2"><legend className="mb-1 text-[13px] font-semibold text-ink">Role</legend>
            {ROLE_INFO.filter(([k]) => k !== "owner" || ctx.role === "owner").map(([k, l, d], i) => <label key={k} className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-line p-3 has-checked:border-teal has-checked:bg-teal-50"><input type="radio" name="role" value={k} defaultChecked={i === 3 - (ctx.role === "owner" ? 0 : 1)} className="mt-1 accent-teal" /><span><b className="block text-[14px]">{l}</b><span className="text-[12.5px] text-muted">{d}</span></span></label>)}
          </fieldset>
        </form>
      </Dialog>
    </>
  );
}
