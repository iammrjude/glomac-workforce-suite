import Link from "next/link";
import { Bell, Check, Download, Plus, ReceiptText, Send } from "lucide-react";
import { Company, Invoice, platformSettings } from "@workforce/db";
import { Badge, Dot, Kpi, LinkBtn, PageHead, Table, cn } from "@/components/ui";
import { Submit } from "@/components/client";
import { daysLate, idOrNull, isOverdue, naira, nowMs, sp, total } from "@/lib/data";
import { monthKey, monthLabel } from "@/lib/metrics";
import type { Ctx } from "@/lib/session";
import { dmed } from "@/lib/time";
import { invoiceStatus } from "../companies/[id]/view";
import { remindAll, sendReminder } from "./actions";

type Q = Record<string, string | string[] | undefined>;
const METHOD: Record<string, string> = { card: "Card", transfer: "Transfer", ussd: "USSD" };

/** O4: invoices and payments. */
export async function Invoices({ ctx, q }: { ctx: Ctx; q: Q }) {
  const f = sp(q.f), company = idOrNull(sp(q.company));
  const [all, settings] = await Promise.all([Invoice.find({ void: { $ne: true }, ...(company ? { companyId: company } : {}) }).sort({ issuedAt: -1, number: -1 }).limit(400).lean(), platformSettings()]);
  const names = new Map((await Company.find({ _id: { $in: [...new Set(all.map((i) => String(i.companyId)))] } }).select("name").lean()).map((c) => [String(c._id), c.name]));
  const now = nowMs();
  const unpaid = all.filter((i) => i.status !== "paid");
  const notDue = unpaid.filter((i) => !isOverdue(i, now));
  const late = unpaid.filter((i) => isOverdue(i, now));
  const b1 = late.filter((i) => daysLate(i, now) <= 30), b2 = late.filter((i) => daysLate(i, now) > 30 && daysLate(i, now) <= 60), b3 = late.filter((i) => daysLate(i, now) > 60);
  const failed = unpaid.filter((i) => i.failedAt);
  const shown = f === "overdue" ? late : f === "notdue" ? notDue : f === "paid" ? all.filter((i) => i.status === "paid") : f === "failed" ? failed : all;
  const month = monthKey(new Date(now));
  const paidThisMonth = all.filter((i) => i.status === "paid" && i.paidAt && monthKey(new Date(i.paidAt)) === month);
  const collected = paidThisMonth.reduce((s, i) => s + total(i), 0);
  const fees = paidThisMonth.reduce((s, i) => s + (i.fee ?? 0), 0);
  const vat = paidThisMonth.reduce((s, i) => s + (i.vat ?? 0), 0);
  const nextMonth = new Date(Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth() + 1, 21));
  const companyName = company ? names.get(String(company)) : undefined;
  const PER = 25;
  const pages = Math.max(1, Math.ceil(shown.length / PER));
  const page = Math.min(pages, Math.max(1, Number(sp(q.page)) || 1));
  const pageHref = (n: number) => { const p = new URLSearchParams(); if (f) p.set("f", f); if (company) p.set("company", String(company)); if (n > 1) p.set("page", String(n)); return `/invoices${p.size ? `?${p}` : ""}`; };
  const chip = (key: string, label: string) => {
    const p = new URLSearchParams(); if (key) p.set("f", key); if (company) p.set("company", String(company));
    return <Link key={key} href={`/invoices${p.size ? `?${p}` : ""}`} className={cn("chip", f === key && "on")} aria-current={f === key ? "true" : undefined}>{label}</Link>;
  };
  const bucket = (tone: string, label: string, list: typeof all) => (
    <div className="card">
      <div className="flex items-center gap-2 text-[13px] text-muted"><Dot tone={tone} />{label}</div>
      <div className="mt-2 font-display text-[22px] font-extrabold text-navy">{naira(list.reduce((s, i) => s + total(i), 0))}</div>
      <div className="text-[12.5px] text-muted">{list.length} invoice{list.length === 1 ? "" : "s"}</div>
    </div>
  );
  const rem = (i: (typeof all)[number]) => (i.status !== "paid" && (isOverdue(i, now) || i.failedAt)
    ? <form action={sendReminder}><input type="hidden" name="number" value={i.number} /><input type="hidden" name="back" value={`/invoices${f ? `?f=${f}` : ""}`} /><Submit variant="s" small pending="Sending…">Send reminder</Submit></form> : null);
  return (
    <>
      <PageHead title="Invoices and payments" sub={companyName ? <>For {companyName} · <Link href="/invoices">show all companies</Link></> : `Payments are collected through Paystack · VAT ${settings.billing?.vatPercent ?? 7.5}% added to every invoice`}
        actions={<>
          <LinkBtn href={`/api/export/vat?month=${month}`} icon={Download} prefetch={false}>VAT report</LinkBtn>
          <form action={remindAll}><Submit variant="s" icon={<Send size={16} aria-hidden />} pending="Sending…">Remind all overdue</Submit></form>
          <LinkBtn variant="p" href="/invoices/new" icon={Plus}>New invoice</LinkBtn>
        </>} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {bucket("teal", "Not due", notDue)}{bucket("gold", "1–30 days", b1)}{bucket("coral", "31–60 days", b2)}{bucket("gray", "Over 60 days", b3)}
      </div>
      <nav aria-label="Filter invoices" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0 md:pb-0">
        {chip("", "All")}{chip("overdue", `Overdue (${late.length})`)}{chip("notdue", "Not due")}{chip("paid", "Paid")}{chip("failed", `Failed card payments${failed.length ? ` (${failed.length})` : ""}`)}
      </nav>
      <Table caption="Invoices" empty="No invoices here."
        cols={[{ label: "Invoice" }, { label: "Company" }, { label: "Issued", hide: "lg", className: "whitespace-nowrap" }, { label: "Amount (with VAT)", num: true }, { label: "Paystack fee", num: true, hide: "lg" }, { label: "Method", hide: "lg" }, { label: "Status" }, { label: "" }]}
        rows={shown.slice((page - 1) * PER, page * PER).map((i) => {
          const [label, tone] = invoiceStatus(i, now);
          const num = <Link href={`/invoices/${i.number}`} className="font-semibold whitespace-nowrap no-underline">{i.number}</Link>;
          const name = names.get(String(i.companyId)) ?? "Deleted company";
          return {
            key: i.number,
            cells: [num, name, dmed(i.issuedAt), naira(total(i)), i.fee ? naira(i.fee) : "—", i.status === "paid" ? METHOD[i.method ?? ""] ?? "—" : "—", <Badge key="b" tone={tone}>{label}</Badge>, rem(i)],
            phone: { title: num, sub: name, right: <Badge tone={tone}>{label}</Badge>, kv: [["Issued", dmed(i.issuedAt)], ["Amount", naira(total(i))], ...(i.status === "paid" ? [["Method", METHOD[i.method ?? ""] ?? "—"] as [string, string], ["Paystack fee", i.fee ? naira(i.fee) : "—"] as [string, string]] : [])], meta: rem(i) },
          };
        })} />
      {pages > 1 ? (
        <nav aria-label="Pages" className="-mt-2 flex items-center justify-between gap-3 text-[13px] text-muted">
          <span>Showing {(page - 1) * PER + 1}–{Math.min(page * PER, shown.length)} of {shown.length}</span>
          <span className="flex gap-2">{page > 1 ? <Link href={pageHref(page - 1)} className="btn bs sm">Newer</Link> : null}{page < pages ? <Link href={pageHref(page + 1)} className="btn bs sm">Older</Link> : null}</span>
        </nav>
      ) : null}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
        <Kpi icon={Check} tone="green" label={`Collected in ${monthLabel(month, "long")}`} value={naira(collected)} sub={`After Paystack fees ${naira(collected - fees)}`} />
        <Kpi icon={ReceiptText} tone="gold" label="VAT to remit" value={naira(vat)} sub={`To FIRS by ${nextMonth.getUTCDate()} ${monthLabel(monthKey(nextMonth), "long")}`} />
        <Kpi icon={Bell} tone="navy" label="Automatic reminders" value={settings.billing?.autoReminders === false ? "Off" : "On"}
          sub={`Day ${(settings.billing?.reminderDays ?? [3, 7, 14]).join(", ").replace(/, (\d+)$/, " and $1")}; read-only after ${settings.billing?.readOnlyAfterDays ?? 30} days`} href={ctx.can("settings") ? "/settings/billing" : undefined} />
      </div>
    </>
  );
}
