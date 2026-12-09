import type { Metadata } from "next";
import { Download, Search } from "lucide-react";
import { AuditLog } from "@workforce/db";
import { Card, PageHead, Table } from "@/components/ui";
import { sp } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { auditRows } from "./query";

export const instant = false;
export const metadata: Metadata = { title: "Audit log" };

const when = (d?: Date | null) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }) : "");

/** L13: every change anyone made. */
export default async function AuditPage({ searchParams }: PageProps<"/settings/audit">) {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  const q = await searchParams;
  const f = { q: sp(q.q), action: sp(q.action), days: Number(sp(q.days) || 30) };
  const [rows, actions] = await Promise.all([auditRows(ctx.company._id, f), AuditLog.distinct("action", { companyId: ctx.company._id })]);
  const qs = new URLSearchParams(Object.entries({ q: f.q, action: f.action, days: String(f.days) }).filter(([, v]) => v)).toString();
  return (
    <>
      <PageHead title="Audit log" sub="Every change, who made it and when. Entries can’t be edited or deleted." crumbs={[{ label: "Settings" }]} actions={<a className="btn bs" href={`/api/export/audit?${qs}`}><Download size={16} aria-hidden />Export CSV</a>} />
      <form className="flex flex-wrap gap-2" role="search">
        <label className="relative min-w-0 flex-1 basis-60"><span className="sr-only">Search the audit log</span><Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden /><input name="q" defaultValue={f.q} placeholder="Search people, actions, details" className="inp pl-9!" /></label>
        <label><span className="sr-only">Action</span><select name="action" defaultValue={f.action} className="inp"><option value="">All actions</option>{(actions as string[]).sort().map((a) => <option key={a}>{a}</option>)}</select></label>
        <label><span className="sr-only">Period</span><select name="days" defaultValue={String(f.days)} className="inp"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option></select></label>
        <button className="btn bs">Filter</button>
      </form>
      <Card pad={false}>
        <Table
          caption="Audit log"
          empty="Nothing matches. Try a longer period."
          cols={[{ label: "When" }, { label: "Who" }, { label: "Action" }, { label: "Detail", hide: "md" }]}
          rows={rows.map((r) => ({ key: String(r._id), cells: [<span key="w" className="whitespace-nowrap">{when(r.createdAt)}</span>, r.actor, <b key="a" className="font-semibold">{r.action}</b>, <span key="d" className="text-muted">{r.target}</span>], phone: { title: r.action, sub: `${r.actor} · ${when(r.createdAt)}`, meta: r.target || undefined } }))}
        />
      </Card>
      {rows.length === 300 ? <p className="text-[12.5px] text-muted">Showing the latest 300. Export the CSV for everything in this period.</p> : null}
    </>
  );
}
