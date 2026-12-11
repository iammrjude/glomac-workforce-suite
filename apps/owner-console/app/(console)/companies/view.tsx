import Link from "next/link";
import { AlertTriangle, Building2, Clock, Download, Plus, Search, Users } from "lucide-react";
import { Card, Kpi, KpiGrid, LinkBtn, PageHead, Table, cn } from "@/components/ui";
import { CoMark, CoWho, PlanBadge, StatusBadge } from "@/components/company";
import { byValue, clientRows, monthYear, naira, nowMs, seatText, sp } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { dshort } from "@/lib/time";

type Q = Record<string, string | string[] | undefined>;

/** O2: client companies. */
export async function Companies({ ctx, q }: { ctx: Ctx; q: Q }) {
  const all = (await clientRows()).sort(byValue);
  const f = sp(q.f), text = sp(q.q).trim().toLowerCase();
  const counts = { active: all.filter((r) => r.status === "active").length, trial: all.filter((r) => r.status === "trial").length, overdue: all.filter((r) => r.overdue > 0).length, free: all.filter((r) => r.planKey === "free" && r.status !== "trial").length };
  const rows = all
    .filter((r) => (f === "active" ? r.status === "active" : f === "trial" ? r.status === "trial" : f === "overdue" ? r.overdue > 0 : f === "free" ? r.planKey === "free" && r.status !== "trial" : true))
    .filter((r) => !text || `${r.name} ${r.owner} ${r.state} ${r.ownerEmail}`.toLowerCase().includes(text));
  const trials = all.filter((r) => r.status === "trial" && r.doc.trialEndsAt).sort((a, b) => +new Date(a.doc.trialEndsAt!) - +new Date(b.doc.trialEndsAt!));
  const soon = trials.filter((r) => +new Date(r.doc.trialEndsAt!) - nowMs() < 7 * 864e5);
  const chip = (key: string, label: string, n: number) => {
    const p = new URLSearchParams(); if (key) p.set("f", key); if (text) p.set("q", text);
    return <Link key={key} href={`/companies${p.size ? `?${p}` : ""}`} className={cn("chip", f === key && "on")} aria-current={f === key ? "true" : undefined}>{label} {n}</Link>;
  };
  return (
    <>
      <PageHead title="Client companies" sub="Only you, the Workforce Suite owner, see this console"
        actions={<><LinkBtn href="/api/export/companies" icon={Download} prefetch={false}>Export</LinkBtn>{ctx.can("companiesEdit") ? <LinkBtn variant="p" href="/companies/new" icon={Plus}>Add company</LinkBtn> : null}</>} />
      <KpiGrid>
        <Kpi icon={Building2} label="Companies" value={all.length} sub={`${all.filter((r) => r.monthly > 0 && r.status !== "suspended").length} paying`} />
        <Kpi icon={Users} tone="navy" label="People managed" value={all.reduce((s, r) => s + r.people, 0).toLocaleString("en-NG")} sub="Across all workspaces" />
        <Kpi icon={Clock} tone="gold" label="Trials ending soon" value={soon.length} sub={soon.length ? soon.map((r) => `${r.name} · ${dshort(r.doc.trialEndsAt)}`).join(", ") : "None in the next 7 days"} />
        <Kpi icon={AlertTriangle} tone="coral" label="At risk" value={counts.overdue} sub="Overdue invoices" />
      </KpiGrid>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter companies" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0 md:pb-0">
          {chip("", "All", all.length)}{chip("active", "Active", counts.active)}{chip("trial", "Trial", counts.trial)}{chip("overdue", "Overdue", counts.overdue)}{chip("free", "Free", counts.free)}
        </nav>
        <form role="search" className="relative w-full md:w-75" action="/companies">
          {f ? <input type="hidden" name="f" value={f} /> : null}
          <label htmlFor="co-q" className="sr-only">Search companies</label>
          <Search size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" aria-hidden />
          <input id="co-q" name="q" defaultValue={text} placeholder="Search companies" className="inp pl-10!" />
        </form>
      </div>
      {rows.length ? (
        <Table caption="Client companies"
          cols={[{ label: "Company" }, { label: "Plan" }, { label: "People", num: true }, { label: "Seats", num: true, hide: "lg" }, { label: "Monthly", num: true }, { label: "Status" }, { label: "Since", hide: "lg" }, { label: "" }]}
          rows={rows.map((r) => ({
            key: r.id, href: `/companies/${r.id}`,
            cells: [<CoWho key="c" id={r.id} name={r.name} initials={r.initials} sub={[r.owner, r.state].filter(Boolean).join(" · ")} />, <PlanBadge key="p" planKey={r.planKey} name={r.planName} />, r.people, seatText(r.seats), r.monthly ? naira(r.monthly) : "—", <StatusBadge key="s" status={r.status} />, monthYear(r.since), <Link key="o" href={`/companies/${r.id}`} className="btn bs sm" aria-label={`Open ${r.name}`}>Open</Link>],
            phone: { lead: <CoMark name={r.name} initials={r.initials} />, title: r.name, sub: [r.owner, r.state].filter(Boolean).join(" · "), kv: [["Plan", <PlanBadge key="p" planKey={r.planKey} name={r.planName} />], ["People", r.people], ["Seats", seatText(r.seats)], ["Monthly", r.monthly ? naira(r.monthly) : "—"], ["Status", <StatusBadge key="s" status={r.status} />], ["Since", monthYear(r.since)]] },
          }))} />
      ) : <Card><p className="text-center text-muted">No companies match{text ? ` “${text}”` : ""}.</p></Card>}
    </>
  );
}
