import type { Metadata } from "next";
import Link from "next/link";
import { FileText, KeyRound, LifeBuoy, Search } from "lucide-react";
import { Company, Invoice, Licence, SupportTicket } from "@workforce/db";
import { Badge, Card, PageHead } from "@/components/ui";
import { CoMark } from "@/components/company";
import { getCtx } from "@/lib/session";
import { naira, sp, total } from "@/lib/data";
import { dmed } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Search" };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Search across companies, invoices, licence keys and tickets, limited to what the role may see. */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const ctx = await getCtx();
  const q = sp((await searchParams).q).trim().slice(0, 80);
  const rx = q ? new RegExp(esc(q), "i") : null;
  const [companies, invoices, keys, tickets] = rx ? await Promise.all([
    ctx.can("companies") ? Company.find({ isGlomac: { $ne: true }, $or: [{ name: rx }, { slug: rx }, { state: rx }] }).select("name slug planKey status").limit(20).lean() : [],
    ctx.can("invoices") ? Invoice.find({ $or: [{ number: rx }, { reference: rx }] }).select("number companyId amount vat status issuedAt").sort({ issuedAt: -1 }).limit(20).lean() : [],
    ctx.can("licences") ? Licence.find({ key: rx }).select("key companyId status expiresAt").limit(20).lean() : [],
    ctx.can("support") ? SupportTicket.find({ $or: [{ subject: rx }, { from: rx }] }).select("subject companyId status createdAt").sort({ createdAt: -1 }).limit(20).lean() : [],
  ]) : [[], [], [], []];
  // Invoices, keys and tickets that belong to a company whose name matches
  const named = rx && (ctx.can("invoices") || ctx.can("licences") || ctx.can("support")) ? await Company.find({ name: rx }).select("_id").limit(20).lean() : [];
  const more = named.length ? await Promise.all([
    ctx.can("invoices") ? Invoice.find({ companyId: { $in: named.map((c) => c._id) } }).select("number companyId amount vat status issuedAt").sort({ issuedAt: -1 }).limit(10).lean() : [],
    ctx.can("licences") ? Licence.find({ companyId: { $in: named.map((c) => c._id) } }).select("key companyId status expiresAt").limit(10).lean() : [],
    ctx.can("support") ? SupportTicket.find({ companyId: { $in: named.map((c) => c._id) } }).select("subject companyId status createdAt").sort({ createdAt: -1 }).limit(10).lean() : [],
  ]) : [[], [], []];
  const uniq = <T extends { _id: unknown }>(a: T[], b: T[]) => [...new Map([...a, ...b].map((x) => [String(x._id), x])).values()];
  const inv = uniq(invoices, more[0]), lic = uniq(keys, more[1]), tix = uniq(tickets, more[2]);
  const ids = [...inv, ...lic, ...tix].map((x) => x.companyId);
  const names = new Map((await Company.find({ _id: { $in: ids } }).select("name").lean()).map((c) => [String(c._id), c.name]));
  const none = rx && !companies.length && !inv.length && !lic.length && !tix.length;
  const row = "flex items-center gap-3 rounded-lg px-2 py-2.5 text-inherit no-underline hover:bg-surface";
  return (
    <>
      <PageHead title="Search" sub={q ? `Results for “${q}”` : "Find a company, invoice, licence key or ticket"} />
      <form action="/search" role="search" className="flex max-w-xl gap-2">
        <label htmlFor="q" className="sr-only">Search</label>
        <input id="q" name="q" defaultValue={q} placeholder="Company name, INV-2026-0141, WS-… key" className="inp flex-1" autoFocus={!q} />
        <button className="btn bp"><Search size={15} aria-hidden />Search</button>
      </form>
      {none ? <Card><p className="text-muted">Nothing matches “{q}”.</p></Card> : null}
      {companies.length ? <Card title="Companies"><ul>{companies.map((c) => <li key={String(c._id)}><Link className={row} href={`/companies/${c._id}`}><CoMark name={c.name} initials={c.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2)} size={32} /><span className="min-w-0 flex-1 font-semibold">{c.name}</span><span className="text-[13px] text-muted capitalize">{c.planKey}</span></Link></li>)}</ul></Card> : null}
      {inv.length ? <Card title="Invoices"><ul>{inv.map((i) => <li key={String(i._id)}><Link className={row} href={`/invoices/${i.number}`}><FileText size={16} className="text-muted" aria-hidden /><span className="min-w-0 flex-1"><b className="block font-semibold">{i.number}</b><span className="text-[13px] text-muted">{names.get(String(i.companyId))} · {dmed(i.issuedAt)}</span></span><span className="text-sm font-semibold">{naira(total(i))}</span><Badge tone={i.status === "paid" ? "teal" : "gold"}>{i.status === "paid" ? "Paid" : "Unpaid"}</Badge></Link></li>)}</ul></Card> : null}
      {lic.length ? <Card title="Licence keys"><ul>{lic.map((l) => <li key={String(l._id)}><Link className={row} href={`/licences/${l._id}`}><KeyRound size={16} className="text-muted" aria-hidden /><span className="min-w-0 flex-1"><b className="block font-mono text-[13px]">{l.key}</b><span className="text-[13px] text-muted">{names.get(String(l.companyId))} · renews {dmed(l.expiresAt)}</span></span></Link></li>)}</ul></Card> : null}
      {tix.length ? <Card title="Support tickets"><ul>{tix.map((t) => <li key={String(t._id)}><Link className={row} href={`/support?f=all&t=${t._id}`}><LifeBuoy size={16} className="text-muted" aria-hidden /><span className="min-w-0 flex-1"><b className="block font-semibold">{t.subject}</b><span className="text-[13px] text-muted">{names.get(String(t.companyId))} · {dmed(t.createdAt)}</span></span><Badge tone={t.status === "closed" ? "gray" : "coral"}>{t.status === "closed" ? "Closed" : t.status === "waiting" ? "Waiting" : "Open"}</Badge></Link></li>)}</ul></Card> : null}
    </>
  );
}
