import type { Metadata } from "next";
import Link from "next/link";
import { Download, Trash2 } from "lucide-react";
import { STAFF_TYPES } from "@workforce/db";
import { Card, cn, Note, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { naira, staffLabel } from "@/lib/data";
import { MANAGER_SETS, teamNames } from "@/lib/report-scope";
import { DATASETS, readQuery } from "@/lib/reports";
import { requireRole } from "@/lib/session";
import { ago } from "@/lib/time";
import { deleteReport, saveReport } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Reports" };

/** I7: the report builder. Everything is in the address, so a report can be saved, shared or downloaded. */
export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const ctx = await requireRole(["owner", "hr", "auditor", "manager"]);
  const sp = await searchParams;
  const { ds: chosen, cols, allowed, f } = readQuery(sp, ctx.role);
  const sets = DATASETS.filter((d) => ctx.role !== "manager" || MANAGER_SETS.includes(d.key));
  const ds = sets.includes(chosen) ? chosen : sets[0]!;
  const team = await teamNames(ctx.company._id, ctx.role, ctx.employee?._id);
  const rows = (await ds.rows(ctx.company._id, f)).filter((r) => !team || team.has(String(r.name)));
  const q = new URLSearchParams();
  q.set("ds", ds.key);
  for (const c of cols) q.append("c", c.key);
  for (const [k, v] of Object.entries(f)) if (v) q.set(k, v);
  const query = q.toString();
  const show = (v: unknown, money?: boolean) => (v === undefined || v === null || v === "" ? "—" : money ? naira(Number(v)) : String(v));
  const dated = ["leave", "attendance", "payroll", "recruitment"].includes(ds.key);
  const saved = ctx.company.savedReports ?? [];
  return (
    <>
      <PageHead title="Reports" sub="Pick a dataset, choose columns and filters, then download or save" actions={<a className="btn bp" href={`/api/report?${query}`}><Download size={16} aria-hidden />Download CSV</a>} />
      <nav aria-label="Dataset" className="-mx-4 overflow-x-auto px-4"><ul className="flex gap-1.5">{sets.map((d) => <li key={d.key}><Link href={`/reports?ds=${d.key}`} aria-current={d.key === ds.key ? "page" : undefined} className={cn("block rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold whitespace-nowrap no-underline", d.key === ds.key ? "bg-navy text-white" : "border border-line bg-white text-[#3a4456]")}>{d.label}</Link></li>)}</ul></nav>
      <div className="grid items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Card title="Columns and filters">
            <form className="flex flex-col gap-4" action="/reports">
              <input type="hidden" name="ds" value={ds.key} />
              <fieldset><legend className="mb-2 text-[13px] font-semibold text-ink">Columns</legend><div className="grid grid-cols-2 gap-x-3 gap-y-2 xl:grid-cols-1">{(ds === chosen ? allowed : ds.cols).map((c) => <label key={c.key} className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" name="c" value={c.key} defaultChecked={cols.some((x) => x.key === c.key)} className="size-4 accent-teal" />{c.label}</label>)}</div></fieldset>
              <div className="field"><label htmlFor="dept">Department</label><select id="dept" name="dept" className="inp" defaultValue={f.dept ?? ""}><option value="">All departments</option>{(ctx.company.departments ?? []).map((d) => <option key={d}>{d}</option>)}</select></div>
              {ds.key !== "recruitment" ? <div className="field"><label htmlFor="type">Staff type</label><select id="type" name="type" className="inp" defaultValue={f.type ?? ""}><option value="">All types</option>{(ds.key === "programmes" ? ["intern", "nysc", "apprentice"] : STAFF_TYPES).map((t) => <option key={t} value={t}>{staffLabel(t)}</option>)}</select></div> : null}
              {ds.key === "employees" || ds.key === "programmes" ? <div className="field"><label htmlFor="status">Status</label><select id="status" name="status" className="inp" defaultValue={f.status ?? ""}><option value="">Current staff</option><option value="exited">People who left</option><option value="all">Everyone</option></select></div> : null}
              {dated ? <div className="grid grid-cols-2 gap-3"><div className="field"><label htmlFor="from">From</label><input id="from" name="from" type="date" className="inp" defaultValue={f.from ?? ""} /></div><div className="field"><label htmlFor="to">To</label><input id="to" name="to" type="date" className="inp" defaultValue={f.to ?? ""} /></div></div> : null}
              <button className="btn bs">Update preview</button>
            </form>
          </Card>
          <Card title="Saved reports">
            {saved.length ? <ul className="list">{saved.map((r) => <li key={r.name} className="justify-between"><Link href={`/reports?${r.query}`} className="min-w-0 text-inherit no-underline"><b className="block truncate text-[14px] text-teal">{r.name}</b><span className="text-[12px] text-muted">{r.by}{r.at ? ` · ${ago(r.at)}` : ""}</span></Link>{ctx.role !== "auditor" ? <form action={deleteReport}><input type="hidden" name="name" value={r.name ?? ""} /><button className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface hover:text-coral" aria-label={`Delete ${r.name}`}><Trash2 size={15} aria-hidden /></button></form> : null}</li>)}</ul> : <p className="text-[13.5px] text-muted">Nothing saved yet.</p>}
            {ctx.role !== "auditor" ? <form action={saveReport} className="mt-4 flex gap-2"><input type="hidden" name="query" value={query} /><label className="flex-1"><span className="sr-only">Report name</span><input name="name" required maxLength={60} placeholder="Name this report" className="inp" /></label><Submit variant="s">Save</Submit></form> : null}
          </Card>
        </div>
        <Card pad={false} title={`Preview · ${rows.length} row${rows.length === 1 ? "" : "s"}`} sub={rows.length > 50 ? "Showing the first 50. The download has every row." : undefined}>
          {ds.key === "payroll" && !f.from && !f.to ? <div className="px-5 pb-3"><Note tone="navy">Showing the latest payroll month. Add dates to include earlier months.</Note></div> : null}
          {rows.length ? (
            <div className="tw rounded-none! border-x-0! border-b-0!">
              <table className="t">
                <caption className="sr-only">{ds.label} report</caption>
                <thead><tr>{cols.map((c) => <th key={c.key} scope="col" className={c.money ? "num" : undefined}>{c.label}</th>)}</tr></thead>
                <tbody>{rows.slice(0, 50).map((r, i) => <tr key={i}>{cols.map((c) => <td key={c.key} className={cn(c.money && "num", "whitespace-nowrap")}>{show(r[c.key], c.money)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ) : <p className="p-6 text-center text-muted">No rows match these filters.</p>}
        </Card>
      </div>
      <p className="text-[12.5px] text-muted">Downloads are CSV files; they open directly in Excel and Google Sheets.</p>
    </>
  );
}
