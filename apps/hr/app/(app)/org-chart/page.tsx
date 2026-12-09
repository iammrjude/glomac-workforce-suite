import type { Metadata } from "next";
import Link from "next/link";
import { Employee } from "@workforce/db";
import { Avatar, Badge, Chips, cn, PageHead } from "@/components/ui";
import { PrintButton } from "@/components/client";
import { sp, STAFF_TONE, staffLabel } from "@/lib/data";
import { getCtx } from "@/lib/session";

export const instant = false;
export const metadata: Metadata = { title: "Org chart" };

type P = { _id: string; name: string; jobTitle: string; department: string; staffType: string; managerId: string; mentorId: string };
const SHOW_TYPE = new Set(["intern", "nysc", "apprentice", "casual", "consultant", "part_time", "contract"]);

function Node({ p, q, small }: { p: P; q: string; small?: boolean }) {
  const hit = q && p.name.toLowerCase().includes(q.toLowerCase());
  return (
    <Link href={`/people/${p._id}`} className={cn("flex min-w-0 items-center gap-2.5 rounded-xl border bg-white px-3 py-2.5 text-inherit no-underline shadow-[0_1px_2px_rgb(16_24_40/.04)] hover:border-teal", hit ? "border-teal ring-2 ring-teal/30" : "border-line", small && "py-2")}>
      <Avatar name={p.name} size={small ? 30 : 36} />
      <span className="min-w-0 flex-1"><b className="block truncate text-[13.5px] text-ink">{p.name}</b><span className="block truncate text-[12px] text-muted">{p.jobTitle}</span>{small && SHOW_TYPE.has(p.staffType) ? <Badge tone={STAFF_TONE[p.staffType]} className="mt-1 !text-[11px]">{staffLabel(p.staffType)}</Badge> : null}</span>
      {!small && SHOW_TYPE.has(p.staffType) ? <Badge tone={STAFF_TONE[p.staffType]} className="text-[11px]!">{staffLabel(p.staffType)}</Badge> : null}
    </Link>
  );
}

function Branch({ p, kids, q, depth }: { p: P; kids: Map<string, P[]>; q: string; depth: number }) {
  const under = kids.get(p._id) ?? [];
  return (
    <li className="flex flex-col gap-2">
      <Node p={p} q={q} small={depth > 1} />
      {under.length ? <ul className="ml-4 flex flex-col gap-2 border-l-2 border-line pl-3">{under.map((c) => <Branch key={c._id} p={c} kids={kids} q={q} depth={depth + 1} />)}</ul> : null}
    </li>
  );
}

/** E4: who reports to whom, as a tree. */
export default async function OrgChartPage({ searchParams }: PageProps<"/org-chart">) {
  const ctx = await getCtx();
  const q = await searchParams;
  const view = sp(q.view) || "all";
  const find = sp(q.q).slice(0, 60);
  const raw = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).select("name jobTitle department staffType managerId mentorId").sort({ name: 1 }).lean();
  let people: P[] = raw.map((r) => ({ _id: String(r._id), name: r.name, jobTitle: r.jobTitle ?? "", department: r.department ?? "", staffType: r.staffType ?? "full_time", managerId: r.managerId ? String(r.managerId) : "", mentorId: r.mentorId ? String(r.mentorId) : "" }));
  const managers = new Set(people.map((p) => p.managerId).filter(Boolean));
  if (view === "managers") people = people.filter((p) => managers.has(p._id) || !p.managerId);
  if (view === "interns") {
    const interns = people.filter((p) => ["intern", "nysc", "apprentice"].includes(p.staffType));
    const sup = new Set(interns.map((i) => i.mentorId || i.managerId));
    people = people.filter((p) => sup.has(p._id)).map((p) => ({ ...p, managerId: "" })).concat(interns.map((i) => ({ ...i, managerId: i.mentorId || i.managerId })));
  }
  const ids = new Set(people.map((p) => p._id));
  const kids = new Map<string, P[]>();
  for (const p of people) if (p.managerId && ids.has(p.managerId)) kids.set(p.managerId, [...(kids.get(p.managerId) ?? []), p]);
  const roots = people.filter((p) => !p.managerId || !ids.has(p.managerId));
  const depts = [...new Set(people.map((p) => p.department).filter(Boolean))].sort();
  const top = roots.length === 1 ? roots[0]! : null;
  const columns = top ? kids.get(top._id) ?? [] : roots;
  const href = (v: string) => `/org-chart?view=${v}${find ? `&q=${encodeURIComponent(find)}` : ""}`;

  return (
    <>
      <PageHead title="Org chart" sub={`${raw.length} people · ${new Set(raw.map((r) => r.department).filter(Boolean)).size} departments`} actions={<><form role="search" className="flex gap-2"><input type="hidden" name="view" value={view} /><label><span className="sr-only">Find a person</span><input name="q" defaultValue={find} placeholder="Find a person" className="inp w-48" type="search" /></label></form><PrintButton>Export PDF</PrintButton></>} />
      <Chips items={[{ label: "Everyone", href: href("all"), on: view === "all" }, { label: "Managers only", href: href("managers"), on: view === "managers" }, { label: "By department", href: href("dept"), on: view === "dept" }, { label: "Interns and their supervisors", href: href("interns"), on: view === "interns" }]} />
      {view === "dept" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {depts.map((d) => {
            const list = people.filter((p) => p.department === d);
            return <section key={d} className="card"><div className="mb-3 flex items-center justify-between"><h2 className="text-[16px]">{d}</h2><span className="text-[12.5px] text-muted">{list.length}</span></div><ul className="flex flex-col gap-2">{list.map((p) => <li key={p._id}><Node p={p} q={find} small /></li>)}</ul></section>;
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5">
          {top ? <div className="w-full max-w-70"><Node p={top} q={find} /></div> : null}
          {top ? <span className="h-5 w-px bg-line" aria-hidden /> : null}
          <ul className="grid w-full items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {columns.map((c) => <Branch key={c._id} p={c} kids={kids} q={find} depth={1} />)}
          </ul>
          {!people.length ? <p className="text-[14px] text-muted">No one to show.</p> : null}
        </div>
      )}
    </>
  );
}
