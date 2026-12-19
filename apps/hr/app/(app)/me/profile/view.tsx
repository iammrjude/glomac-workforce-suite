// apps/hr/app/(app)/me/profile/view.tsx
import { Pencil } from "lucide-react";
import { Employee, type EmployeeDoc } from "@workforce/db";
import { Avatar, Badge, Card, KV, LinkBtn } from "@/components/ui";
import { Submit } from "@/components/client";
import { STAFF_TONE, staffLabel } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { ROLE_LABEL } from "@/lib/session";
import { ago } from "@/lib/time";
import { changePassword, requestPayChange } from "../actions";
import { PasswordInput } from "@workforce/ui/client";

/** B9: my own details, pay details and sign-in settings. */
export async function MyProfile({ ctx, e }: { ctx: Ctx; e: EmployeeDoc | null }) {
  const manager = e?.managerId ? await Employee.findById(e.managerId).select("name").lean() : null;
  const name = e?.name ?? ctx.user.name;
  return (
    <>
      <section className="card flex flex-wrap items-center gap-4">
        <Avatar name={name} size={64} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h1>{name}</h1>{e ? <Badge tone={STAFF_TONE[e.staffType ?? "full_time"]}>{staffLabel(e.staffType)}</Badge> : <Badge tone="navy">{ROLE_LABEL[ctx.role]}</Badge>}</div>
          <p className="mt-1 text-[14px] text-muted">{e ? [e.jobTitle, e.department, e.staffNo, manager ? `reports to ${manager.name}` : ""].filter(Boolean).join(" · ") : ctx.user.email}</p>
        </div>
        {e ? <LinkBtn href="/me/profile/edit" icon={Pencil}>Edit my details</LinkBtn> : null}
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Contact">
          <KV items={[["Work email", e?.email || ctx.user.email], ["Phone", e?.phone || "—"], ["Home address", e?.address || "—"], ["Next of kin", e?.emergencyContact || "—"]]} />
        </Card>
        {e ? (
          <Card title="Pay and tax" id="pay">
            <KV items={[["Bank", e.bankName ? `${e.bankName} ****${e.accountLast4}` : "Not set"], ["Pension", e.pfa || "—"], ["Staff ID", e.staffNo], ["Location", e.location || "—"]]} />
            <details className="mt-4">
              <summary className="cursor-pointer text-[13px] font-semibold text-teal">Request a change</summary>
              <form action={requestPayChange} className="mt-3 flex flex-col gap-3">
                <div className="field"><label htmlFor="what">What needs to change?</label><textarea id="what" name="what" rows={3} className="inp" placeholder="For example: new bank account at Access Bank" required /></div>
                <Submit small className="self-start">Send to HR</Submit>
              </form>
            </details>
          </Card>
        ) : null}
        <Card title="Sign-in and security" id="security">
          <ul className="list">
            <li className="justify-between"><span><b className="block text-[14px]">Email</b><span className="text-[12.5px] text-muted">{ctx.user.email}</span></span></li>
            <li className="justify-between"><span><b className="block text-[14px]">Last sign-in</b><span className="text-[12.5px] text-muted">{ctx.user.lastLoginAt ? ago(ctx.user.lastLoginAt) : "—"}</span></span></li>
            <li className="justify-between"><span><b className="block text-[14px]">Two-factor sign-in</b><span className="text-[12.5px] text-muted">{ctx.company.security?.twoFactor ? "Required by your company" : "Off"}</span></span></li>
          </ul>
          <details className="mt-4">
            <summary className="cursor-pointer text-[13px] font-semibold text-teal">Change password</summary>
            <form action={changePassword} className="mt-3 flex flex-col gap-3">
              <div className="field"><label htmlFor="current">Current password</label><PasswordInput id="current" name="current" autoComplete="current-password" required className="inp" /></div>
              <div className="field"><label htmlFor="password">New password</label><PasswordInput id="password" name="password" autoComplete="new-password" minLength={10} required className="inp" /><span className="hint">At least 10 characters</span></div>
              <div className="field"><label htmlFor="confirm">New password again</label><PasswordInput id="confirm" name="confirm" autoComplete="new-password" required className="inp" /></div>
              <Submit small className="self-start">Change password</Submit>
            </form>
          </details>
        </Card>
      </div>
    </>
  );
}
