import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Check, CreditCard, Globe, Mail, Plus, Star, Trash2, User as UserIcon } from "lucide-react";
import { Company, Employee, Invoice, PayrollRun, Plan, platformSettings, User } from "@workforce/db";
import { Badge, Bar, Card, Kpi, KpiGrid, LinkBtn, Note, Table } from "@/components/ui";
import { CopyButton, ConfirmSubmit } from "@/components/client";
import { CoMark, PlanBadge, StatusBadge } from "@/components/company";
import { activeUsers, FEATURES, featureOn, health } from "@/lib/company";
import { clientRows, DAY, gb, hrUrl, idOrNull, isOverdue, daysLate, monthYearLong, naira, nowMs, seatText, total, workspaceHost } from "@/lib/data";
import { monthKey } from "@/lib/metrics";
import type { Ctx } from "@/lib/session";
import { dlong, dmed, dshort } from "@/lib/time";
import { deleteNote } from "../actions";

const METHOD: Record<string, string> = { card: "card", transfer: "transfer", ussd: "USSD" };

export function invoiceStatus(i: { status?: string | null; dueAt?: Date | null; paidAt?: Date | null; method?: string | null; failedAt?: Date | null; void?: boolean | null }, now = nowMs()): [string, string] {
  if (i.void) return ["Cancelled", "gray"];
  if (i.status === "paid") return [`Paid ${dshort(i.paidAt)}${i.method && METHOD[i.method] ? ` · ${METHOD[i.method]}` : ""}`, "teal"];
  if (isOverdue(i, now)) return [`${daysLate(i, now)} day${daysLate(i, now) === 1 ? "" : "s"} overdue`, "coral"];
  if (i.failedAt) return ["Card payment failed", "coral"];
  return ["Not due", "gray"];
}

/** O3: one client company. */
export async function CompanyDetail({ ctx, id }: { ctx: Ctx; id: string }) {
  const oid = idOrNull(id);
  const c = oid ? await Company.findOne({ _id: oid, isGlomac: { $ne: true } }).lean() : null;
  if (!c) notFound();
  const [[row], plan, invoices, owner, settings, active, ran] = await Promise.all([
    clientRows({ _id: c._id }),
    Plan.findOne({ key: c.planKey }).lean(),
    Invoice.find({ companyId: c._id, void: { $ne: true } }).sort({ issuedAt: -1 }).lean(),
    User.findOne({ companyId: c._id, role: "owner" }).sort({ createdAt: 1 }).lean(),
    platformSettings(),
    activeUsers([c._id]),
    PayrollRun.exists({ companyId: c._id, period: monthKey(new Date(nowMs() - 30 * DAY)) }),
  ]);
  const r = row!;
  const ownerEmp = owner?.employeeId ? await Employee.findById(owner.employeeId).select("jobTitle").lean() : null;
  const users = active.get(String(c._id))?.users ?? 0;
  const h = await health(c, r.people, users, !!ran);
  const vat = (settings.billing?.vatPercent ?? 7.5) / 100;
  const paid = invoices.filter((i) => i.status === "paid");
  const lateCount = paid.filter((i) => i.paidAt && i.dueAt && +new Date(i.paidAt) - +new Date(i.dueAt) > 7 * DAY).length;
  const now = new Date(nowMs());
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const upcoming = invoices.find((i) => i.status !== "paid" && i.dueAt && +new Date(i.dueAt) > nowMs());
  const lastMethod = paid[0]?.method;
  const storageGB = plan?.storageGB ?? 10;
  const edit = ctx.can("companiesEdit");
  const inviteLink = owner?.status === "invited" && owner.inviteToken ? `${hrUrl()}/invite/${owner.inviteToken}` : null;
  return (
    <>
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[13px] text-muted"><Link href="/companies" className="text-muted no-underline hover:text-navy">Client companies</Link><span aria-hidden>/</span><span>{c.name}</span></nav>
      <section className="card flex flex-wrap items-center gap-5">
        <CoMark name={c.name} initials={c.initials || c.name.slice(0, 2)} size={64} />
        <div className="min-w-0 flex-1 basis-80">
          <div className="flex flex-wrap items-center gap-2.5"><h1>{c.name}</h1><PlanBadge planKey={r.planKey} name={`${r.planName} plan`} /><StatusBadge status={r.status} /></div>
          <p className="mt-1 text-sm text-muted">{[c.industry, c.address || c.state, `customer since ${monthYearLong(r.since)}`].filter(Boolean).join(" · ")}</p>
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[#3a4456]">
            {owner ? <span className="flex items-center gap-1.5"><UserIcon size={14} className="text-muted" aria-hidden />{owner.name}{ownerEmp?.jobTitle ? `, ${ownerEmp.jobTitle}` : ""}</span> : null}
            {r.ownerEmail ? <span className="flex items-center gap-1.5"><Mail size={14} className="text-muted" aria-hidden />{r.ownerEmail}</span> : null}
            <span className="flex items-center gap-1.5"><Globe size={14} className="text-muted" aria-hidden />{workspaceHost(c.slug)}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {r.ownerEmail ? <a href={`mailto:${r.ownerEmail}?subject=${encodeURIComponent(`Your ${settings.business?.product ?? "Workforce Suite"} workspace`)}`} className="btn bs"><Mail size={16} aria-hidden />Email owner</a> : null}
          {edit ? <LinkBtn href={`/companies/${c._id}/plan`}>Change plan</LinkBtn> : null}
          {edit && ctx.role === "owner" ? (c.status === "suspended" ? <LinkBtn href={`/companies/${c._id}/suspend`} variant="p">Reactivate</LinkBtn> : <LinkBtn href={`/companies/${c._id}/suspend`} variant="d">Suspend</LinkBtn>) : null}
        </div>
      </section>
      {inviteLink ? (
        <Note tone="navy" className="items-center!">
          <div className="flex flex-wrap items-center gap-3"><span className="min-w-0 flex-1">{owner!.name} hasn’t set a password yet. Send them this invitation link: <span className="break-all font-mono text-[12.5px]">{inviteLink}</span></span><CopyButton text={inviteLink}>Copy invitation link</CopyButton></div>
        </Note>
      ) : null}
      {c.status === "trial" && c.trialEndsAt ? <Note tone="gold">Free trial until {dlong(c.trialEndsAt)}. No invoice is sent during the trial.</Note> : null}
      {c.lockPausedUntil && +new Date(c.lockPausedUntil) > nowMs() ? <Note tone="gold">The automatic read-only lock is paused until {dlong(c.lockPausedUntil)}.</Note> : null}
      <KpiGrid>
        <Kpi icon={CreditCard} label="Monthly fee" value={r.monthly ? naira(r.monthly) : "₦0"} sub={r.monthly ? `${naira(r.monthly * (1 + vat))} with VAT${c.billing === "yearly" ? " · billed yearly" : ""}` : c.status === "trial" ? "Trial" : "Free plan"} />
        <Kpi icon={Check} tone="green" label="Paid so far" value={naira(paid.reduce((s, i) => s + total(i), 0))} sub={`${paid.length} invoice${paid.length === 1 ? "" : "s"}, ${lateCount ? `${lateCount} paid late` : "none late"}`} />
        <Kpi icon={Calendar} tone="navy" label="Next invoice" value={r.monthly ? dshort(upcoming?.dueAt ?? next) : "—"} sub={r.monthly ? (lastMethod === "card" ? "Last paid by card" : lastMethod === "transfer" ? "Last paid by bank transfer" : "No payment yet") : "Nothing to invoice"} />
        <Kpi icon={Star} tone="gold" label="Health score" value={h.score} sub={h.text} />
      </KpiGrid>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Invoices" pad={false} action={ctx.can("invoices") ? <Link href={`/invoices?company=${c._id}`}>All invoices</Link> : undefined}>
            <Table caption={`Invoices for ${c.name}`} empty="No invoices yet."
              cols={[{ label: "Invoice" }, { label: "Date" }, { label: "Amount", num: true }, { label: "Status" }]}
              rows={invoices.slice(0, 4).map((i) => {
                const [label, tone] = invoiceStatus(i);
                const link = ctx.can("invoices") ? <Link href={`/invoices/${i.number}`} className="font-semibold no-underline">{i.number}</Link> : <b className="font-semibold">{i.number}</b>;
                return { key: i.number, cells: [link, dmed(i.issuedAt), naira(total(i)), <Badge key="b" tone={tone}>{label}</Badge>], phone: { title: link, sub: dmed(i.issuedAt), kv: [["Amount", naira(total(i))], ["Status", <Badge key="b" tone={tone}>{label}</Badge>]] } };
              })} />
          </Card>
          <Card title="Usage">
            <ul className="flex flex-col">
              {([["Employees", `${r.people} people · ${seatText(r.seats)} seats`, plan?.maxPeople && plan.maxPeople < 99999 ? (r.seats / plan.maxPeople) * 100 : 60],
                ["Storage", `${gb(r.storageMB)} of ${storageGB} GB`, (r.storageMB / 1024 / storageGB) * 100],
                ["Active users this month", `${users} of ${r.people}`, r.people ? (users / r.people) * 100 : 0]] as const).map(([k, v, p]) => (
                <li key={k} className="border-t border-[#eef0f3] py-3.5 first:border-t-0 first:pt-0 last:pb-0">
                  <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm"><span>{k}</span><b>{v}</b></div>
                  <Bar value={p} label={k} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Features" action={edit ? <Link href={`/companies/${c._id}/features`}>Edit</Link> : undefined}>
            <ul className="list">
              {FEATURES.map((f) => <li key={f.key} className="justify-between"><span className="text-sm">{f.label}</span>{featureOn(c, f) ? <Badge tone="teal">On</Badge> : <Badge tone="gray">Off</Badge>}</li>)}
            </ul>
          </Card>
          <Card title="Notes" action={<LinkBtn small href={`/companies/${c._id}/notes`} icon={Plus}>Add</LinkBtn>}>
            {c.consoleNotes?.length ? (
              <ul className="list">
                {c.consoleNotes.map((n, i) => (
                  <li key={i} className="items-start! justify-between">
                    <span className="min-w-0"><span className="block text-sm">{n.text}</span><span className="text-[12.5px] text-muted">{n.team} · {dshort(n.at)}{n.by ? ` · ${n.by}` : ""}</span></span>
                    {edit ? <form action={deleteNote}><input type="hidden" name="id" value={String(c._id)} /><input type="hidden" name="i" value={i} /><ConfirmSubmit variant="s" message="Delete this note?"><Trash2 size={14} aria-hidden /><span className="sr-only">Delete note</span></ConfirmSubmit></form> : null}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No notes yet.</p>}
          </Card>
          <Card title="Support access">
            <p className="text-sm">{c.security?.allowGlomacSupport ? "Granted. Glomac support may open this workspace to help." : "Not granted. Glomac staff can’t open this company’s employee data."}</p>
            <p className="mt-1 text-[12.5px] text-muted">Only the company can change this, in its Security settings.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
