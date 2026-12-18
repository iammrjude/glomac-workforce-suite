// apps/hr/app/(app)/settings/users/view.tsx
import { UserPlus } from "lucide-react";
import { Employee, User } from "@workforce/db";
import { Badge, Card, LinkBtn, Note, PageHead, Table, Who } from "@/components/ui";
import { AutoSubmitSelect, CopyButton, Submit } from "@/components/client";
import type { Ctx } from "@/lib/session";
import { ago } from "@/lib/time";
import { inviteAll, updateUser } from "../actions";

export const ROLE_INFO: Array<[string, string, string]> = [
  ["owner", "Company Owner", "Everything, including billing and final approvals"],
  ["hr", "HR Officer", "Settings, users and all HR work: people, hiring, leave, payroll"],
  ["manager", "Line Manager", "Their team only; no salaries"],
  ["finance", "Finance Officer", "Their own records, plus payroll: confirms the Finance check"],
  ["employee", "Staff Member", "Their own records, pay and leave"],
  ["intern", "Intern", "Their programme, logbook and pay"],
  ["auditor", "Auditor", "Read-only, for payroll and compliance checks"],
];
const label = (r?: string | null) => ROLE_INFO.find(([k]) => k === r)?.[1] ?? r ?? "";

/** L9: everyone who can sign in, and what they can do. */
export async function Users({ ctx }: { ctx: Ctx }) {
  const [users, staff] = await Promise.all([
    User.find({ companyId: ctx.company._id }).sort({ status: 1, name: 1 }).lean(),
    Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).select("email").lean(),
  ]);
  const has = new Set(users.flatMap((u) => [String(u.employeeId ?? ""), u.email]));
  const without = staff.filter((s) => !has.has(String(s._id)) && !has.has(s.email ?? "")).length;
  const noEmail = staff.filter((s) => !has.has(String(s._id)) && !s.email).length;
  const active = users.filter((u) => u.status === "active").length;
  const base = process.env.NEXT_PUBLIC_HR_URL ?? "";
  const roles = ROLE_INFO.filter(([k]) => k !== "owner" || ctx.role === "owner").map(([k, l]) => [k, l] as [string, string]);
  return (
    <>
      <PageHead title="Users and roles" sub={`${active} active account${active === 1 ? "" : "s"} · ${without} staff without app access`} crumbs={[{ label: "Settings" }]} actions={<LinkBtn variant="p" href="/settings/users/invite" icon={UserPlus}>Invite user</LinkBtn>} />
      {without ? (
        <Note tone="gold" className="flex flex-wrap items-center gap-3">
          <span className="flex-1">{without} staff don’t have app access yet{noEmail ? ` (${noEmail} have no email on their record)` : ""}.</span>
          {without > noEmail ? <form action={inviteAll}><Submit small variant="s">Invite all {without - noEmail}</Submit></form> : null}
        </Note>
      ) : null}
      <Card pad={false}>
        <Table
          caption="Users"
          cols={[{ label: "User" }, { label: "Role" }, { label: "Status" }, { label: "Last sign-in", hide: "md" }, { label: "" }]}
          rows={users.map((u) => {
            const self = String(u._id) === String(ctx.user._id);
            const locked = self || (u.role === "owner" && ctx.role !== "owner");
            const role = locked ? <Badge tone="navy">{label(u.role)}</Badge> : <form action={updateUser}><input type="hidden" name="id" value={String(u._id)} /><AutoSubmitSelect name="role" value={u.role} label={`Role for ${u.name}`} options={u.role === "owner" || ctx.role === "owner" ? roles : roles.filter(([k]) => k !== "owner")} /></form>;
            const status = u.status === "disabled" ? <Badge tone="gray">Disabled</Badge> : u.status === "invited" ? <Badge tone="gold">Invited</Badge> : <Badge tone="green">Active</Badge>;
            const act = locked ? (self ? <span className="text-[12.5px] text-muted">You</span> : null) : (
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {u.status === "invited" && u.inviteToken ? <CopyButton text={`${base}/invite/${u.inviteToken}`}>Copy invite link</CopyButton> : null}
                <form action={updateUser}><input type="hidden" name="id" value={String(u._id)} /><Submit small variant="s" name="status" value={u.status === "disabled" ? "active" : "disabled"}>{u.status === "disabled" ? "Enable" : "Disable"}</Submit></form>
              </div>
            );
            return { key: String(u._id), cells: [<Who key="w" name={u.name} sub={u.email} />, role, status, u.lastLoginAt ? ago(u.lastLoginAt) : u.status === "invited" ? `Invited by ${u.invitedBy || "HR"}` : "Never", act], phone: { title: u.name, sub: u.email, right: status, meta: <div className="flex flex-wrap items-center gap-2">{role}{act}</div> } };
          })}
        />
      </Card>
      <Card title="What each role can do">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{ROLE_INFO.map(([k, l, d]) => <div key={k}><dt className="font-semibold text-ink">{l}</dt><dd className="text-[13.5px] text-muted">{d}</dd></div>)}</dl>
      </Card>
    </>
  );
}
