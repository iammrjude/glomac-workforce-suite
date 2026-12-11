import Link from "next/link";
import { AlertTriangle, Plus } from "lucide-react";
import { platformSettings, User } from "@workforce/db";
import { Avatar, Badge, Card, LinkBtn, Note, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { gatewayText } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { saveBusiness } from "./actions";

export const ROLE_TEXT: Record<string, string> = { owner: "Owner · full access", sales: "Client companies and invoices", support: "Read-only, only with client permission" };

/** O10: owner settings. */
export async function Settings({ ctx }: { ctx: Ctx }) {
  const [s, team] = await Promise.all([platformSettings(), User.find({ role: "glomac_admin" }).sort({ createdAt: 1 }).select("name email consoleRole status").lean()]);
  const b = s.business!;
  const bill = s.billing!;
  const missing = [!b.rcNumber && "RC number", !b.tin && "TIN", !b.bankAccount && "bank details"].filter(Boolean) as string[];
  const field = (id: string, label: string, value: string | null | undefined, type = "text", max = 120) => (
    <div className="field"><label htmlFor={id}>{label}</label><input id={id} name={id} type={type} defaultValue={value ?? ""} placeholder="To be added" maxLength={max} className="inp" /></div>
  );
  const days = (bill.reminderDays ?? [3, 7, 14]).join(", ").replace(/, (\d+)$/, " and $1");
  return (
    <>
      <PageHead title="Owner settings" sub={`${b.company || "Glomac"} — the company that owns and sells ${b.product || "Workforce Suite"}`} actions={<Submit form="biz">Save changes</Submit>} />
      {missing.length ? <Note tone="gold" icon={AlertTriangle}>Add {b.company || "Glomac"}’s {missing.join(", ").replace(/, ([^,]*)$/, " and $1")} before sending invoices to new clients.</Note> : null}
      <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Business details" sub="Shown on every invoice and on the website">
          <form id="biz" action={saveBusiness} className="grid gap-4 sm:grid-cols-2">
            {field("company", "Company", b.company)}
            {field("product", "Product name", b.product)}
            {field("salesEmail", "Sales email", b.salesEmail, "email")}
            {field("phone", "Phone", b.phone, "tel", 40)}
            {field("rcNumber", "RC number", b.rcNumber, "text", 40)}
            {field("tin", "TIN (for VAT)", b.tin, "text", 40)}
            {field("bankAccount", "Bank account for transfers", b.bankAccount, "text", 160)}
            {field("address", "Office address", b.address, "text", 200)}
          </form>
        </Card>
        <Card title="Billing rules" action={<Link href="/settings/billing">Edit</Link>}>
          <dl className="list">
            {([["VAT on invoices", `${bill.vatPercent ?? 7.5}%`], ["Payment terms", bill.terms || "Due on issue"], ["Read-only after", `${bill.readOnlyAfterDays ?? 30} days overdue`], ["Suspend after", `${bill.suspendAfterDays ?? 60} days overdue`],
              ["Reminders", bill.autoReminders === false ? "Off" : `Day ${days}`], ["Payment gateway", gatewayText()], ["Card fee", bill.cardFee || "—"]] as const).map(([k, v]) => (
              <div key={k} className="justify-between gap-4"><dt className="text-sm">{k}</dt><dd className="m-0 text-right text-[13.5px] font-semibold">{v}</dd></div>
            ))}
          </dl>
        </Card>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Glomac team access" action={<LinkBtn small href="/settings/team/new" icon={Plus}>Invite</LinkBtn>}>
          <ul className="list">
            {team.map((u) => (
              <li key={String(u._id)} className="justify-between gap-3">
                <span className="flex min-w-0 items-center gap-3"><Avatar name={u.name} size={34} />
                  <span className="min-w-0"><b className="block truncate text-[14.5px] font-semibold">{u.name}{String(u._id) === String(ctx.user._id) ? <span className="font-normal text-muted"> (you)</span> : null}</b>
                    <span className="text-[13px] text-muted">{ROLE_TEXT[u.consoleRole ?? "owner"]}</span></span></span>
                <span className="flex shrink-0 items-center gap-2">{u.status === "invited" ? <Badge tone="sky">Invited</Badge> : u.status === "disabled" ? <Badge tone="gray">Off</Badge> : null}<LinkBtn small href={`/settings/team/${u._id}`}>Edit</LinkBtn></span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-muted">Glomac staff cannot open a client’s employee data unless the client grants support access.</p>
        </Card>
        <Card title="Website and legal">
          <ul className="list">
            {(s.legal ?? []).map((l) => (
              <li key={l.key} className="justify-between gap-3"><span className="text-sm">{l.name}</span><span className="flex items-center gap-3"><span className="text-[13px] text-muted">Version {l.version}</span><LinkBtn small href={`/settings/legal/${l.key}`}>Edit</LinkBtn></span></li>
            ))}
            <li className="justify-between gap-3"><span className="text-sm">Status page</span><span className="flex min-w-0 items-center gap-3"><span className="truncate text-[13px] text-muted">{s.statusPage ? s.statusPage.replace(/^https:\/\//, "") : "Not set"}</span><LinkBtn small href="/settings/legal/status">Edit</LinkBtn></span></li>
          </ul>
        </Card>
      </div>
    </>
  );
}
