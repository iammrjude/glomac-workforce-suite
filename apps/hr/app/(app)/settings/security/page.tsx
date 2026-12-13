// apps/hr/app/(app)/settings/security/page.tsx
import type { Metadata } from "next";
import { Download } from "lucide-react";
import { Card, KV, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { saveSecurity } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Security and sign-in" };

/** L12: how people sign in, and who else can see your data. */
export default async function SecurityPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const s = ctx.company.security;
  return (
    <form action={saveSecurity} className="flex flex-col gap-5">
      <PageHead title="Security and sign-in" sub="Sign-in methods, protection and support access" crumbs={[{ label: "Settings" }]} actions={<Submit>Save changes</Submit>} />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Sign-in methods">
          <ul className="list text-[14px]">
            <li className="justify-between"><span><b className="block">Email and password</b><span className="text-[12.5px] text-muted">Office staff</span></span><span className="text-[13px] font-semibold text-teal">On</span></li>
            <li className="justify-between"><span><b className="block">Email with a one-time code</b><span className="text-[12.5px] text-muted">No password needed: we email a 6-digit code. Sign-in by phone (SMS) is planned for later.</span></span><span className="text-[13px] font-semibold text-teal">On</span></li>
            <li className="justify-between"><span><b className="block">Google or Microsoft single sign-on</b><span className="text-[12.5px] text-muted">Needs the single sign-on integration</span></span><span className="text-[13px] text-muted">Off</span></li>
          </ul>
        </Card>
        <Card title="Protection">
          <div className="flex flex-col gap-4">
            <label className="flex items-start gap-3"><input type="checkbox" name="twoFactor" defaultChecked={!!s?.twoFactor} className="mt-1 size-4 accent-teal" /><span><b className="block text-[14px]">Two-factor sign-in for owner and HR</b><span className="text-[12.5px] text-muted">Owners and HR type a 6-digit code we email them after their password.</span></span></label>
            <div className="field"><label htmlFor="sessionHours">Sign people out after (hours)</label><input id="sessionHours" name="sessionHours" type="number" min={1} max={72} className="inp w-32" defaultValue={s?.sessionHours ?? 12} /></div>
            <p className="text-[12.5px] text-muted">Passwords must be at least 10 characters. A one-time code stops working after 5 wrong tries or 10 minutes.</p>
          </div>
        </Card>
        <Card title="Glomac support access">
          <label className="flex items-start gap-3"><input type="checkbox" name="allowGlomacSupport" defaultChecked={!!s?.allowGlomacSupport} className="mt-1 size-4 accent-teal" /><span><b className="block text-[14px]">Let Glomac support see our data</b><span className="text-[12.5px] text-muted">Off by default. Switch it on when you need help; every action they take goes in your audit log.</span></span></label>
        </Card>
        <Card title="Your data">
          <KV cols={1} items={[["Where it is stored", "MongoDB Atlas cloud · encrypted"], ["Backups", "Daily, kept by the database provider"], ["Salaries visible to managers", "Off"]]} />
          <a href="/api/export/people" className="btn bs mt-4"><Download size={16} aria-hidden />Export staff records (CSV)</a>
        </Card>
      </div>
    </form>
  );
}
