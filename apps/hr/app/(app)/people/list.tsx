import Link from "next/link";
import { Download, FileSpreadsheet, SearchX, UserPlus, Users } from "lucide-react";
import { Employee, STAFF_TYPES } from "@workforce/db";
import { Avatar, Badge, Chips, Empty, LinkBtn, PageHead, Table } from "@/components/ui";
import { STAFF_TONE, staffLabel, statusOf, visibleEmployeeFilter } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { dshort } from "@/lib/time";

export type PeopleQuery = { q: string; type: string; dept: string; loc: string; status: string; page: number };
const PER = 25;

/** E1 (with O2 and O3): everyone, with filters. Managers see their own team. */
export async function PeopleList({ ctx, query }: { ctx: Ctx; query: PeopleQuery }) {
  const base = visibleEmployeeFilter(ctx);
  const filter: Record<string, unknown> = { ...base };
  if (query.type) filter.staffType = query.type;
  if (query.dept) filter.department = query.dept;
  if (query.loc) filter.location = query.loc;
  filter.status = query.status ? query.status : { $ne: "exited" };
  if (query.q) {
    const rx = new RegExp(query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$and = [{ $or: [{ name: rx }, { email: rx }, { staffNo: rx }, { jobTitle: rx }, { phone: rx }] }];
  }
  const [total, all, rows, counts] = await Promise.all([
    Employee.countDocuments({ ...base, status: { $ne: "exited" } }),
    Employee.find(base).select("department location").lean(),
    Employee.find(filter).sort({ name: 1 }).skip((query.page - 1) * PER).limit(PER).lean(),
    Employee.aggregate<{ _id: string; n: number }>([{ $match: { ...base, status: { $ne: "exited" } } }, { $group: { _id: "$staffType", n: { $sum: 1 } } }]),
  ]);
  const found = await Employee.countDocuments(filter);
  const managers = new Map((await Employee.find({ _id: { $in: rows.map((r) => r.managerId).filter(Boolean) } }).select("name").lean()).map((m) => [String(m._id), m.name]));
  const depts = [...new Set(all.map((a) => a.department).filter(Boolean))].sort();
  const locs = [...new Set(all.map((a) => a.location).filter(Boolean))].sort();
  const canEdit = ctx.role === "owner" || ctx.role === "hr";
  const qs = (o: Partial<PeopleQuery>) => {
    const m = { ...query, page: 1, ...o };
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(m)) if (v && !(k === "page" && v === 1)) p.set(k, String(v));
    const s = p.toString();
    return `/people${s ? `?${s}` : ""}`;
  };
  const countBy = new Map(counts.map((c) => [c._id, c.n]));
  const pages = Math.max(1, Math.ceil(found / PER));

  if (total <= 1 && !query.q && canEdit) {
    return (
      <>
        <PageHead title="Employees" sub="Nobody here yet but you" />
        <Empty icon={Users} title="Add your first people" text="Bring in everyone at once from Excel, or add people one by one. Staff can then sign in, see payslips and ask for leave." action={<div className="flex flex-wrap justify-center gap-2.5"><LinkBtn href="/people/import" icon={FileSpreadsheet}>Import from Excel</LinkBtn><LinkBtn variant="p" href="/people/new" icon={UserPlus}>Add a person</LinkBtn></div>} />
      </>
    );
  }

  return (
    <>
      <PageHead
        title={ctx.role === "manager" ? "My team" : "Employees"}
        sub={`${total} people · ${counts.length} staff type${counts.length === 1 ? "" : "s"} · ${depts.length} department${depts.length === 1 ? "" : "s"}`}
        actions={canEdit ? <><LinkBtn href="/people/import" icon={FileSpreadsheet}>Import from Excel</LinkBtn><a href="/api/export/people" className="btn bs"><Download size={16} aria-hidden />Export</a><LinkBtn variant="p" href="/people/new" icon={UserPlus}>Add person</LinkBtn></> : ctx.role === "auditor" ? <a href="/api/export/people" className="btn bs"><Download size={16} aria-hidden />Export</a> : undefined}
      />
      <Chips items={[{ label: "All", href: qs({ type: "" }), on: !query.type, n: total }, ...STAFF_TYPES.filter((t) => countBy.get(t)).map((t) => ({ label: staffLabel(t), href: qs({ type: t }), on: query.type === t, n: countBy.get(t) }))]} />
      <form className="grid grid-cols-2 gap-2.5 md:flex md:flex-wrap md:items-center" role="search">
        {query.type ? <input type="hidden" name="type" value={query.type} /> : null}
        <label className="col-span-2 md:w-72"><span className="sr-only">Search employees</span><input name="q" defaultValue={query.q} placeholder="Search name, ID, email or phone" className="inp" type="search" /></label>
        <label><span className="sr-only">Department</span><select name="dept" defaultValue={query.dept} className="inp md:w-48"><option value="">All departments</option>{depts.map((d) => <option key={d}>{d}</option>)}</select></label>
        <label><span className="sr-only">Location</span><select name="loc" defaultValue={query.loc} className="inp md:w-44"><option value="">All locations</option>{locs.map((d) => <option key={d}>{d}</option>)}</select></label>
        <label><span className="sr-only">Status</span><select name="status" defaultValue={query.status} className="inp md:w-40"><option value="">Current staff</option><option value="active">Active</option><option value="probation">Probation</option><option value="on_leave">On leave</option><option value="exited">Left</option></select></label>
        <button type="submit" className="btn bs">Filter</button>
      </form>
      {!rows.length ? (
        <Empty icon={SearchX} title={query.q ? `No one matches “${query.q}”` : "No one matches these filters"} text="Check the spelling, or search by staff ID, email or phone number." action={<LinkBtn href="/people">Clear filters</LinkBtn>} />
      ) : (
        <>
          <Table
            caption="Employees"
            cols={[{ label: "Name" }, { label: "ID", hide: "lg" }, { label: "Department" }, { label: "Staff type" }, { label: "Manager", hide: "lg" }, { label: "Start date", hide: "lg" }, { label: "Status" }, { label: "" }]}
            rows={rows.map((p) => {
              const [st, tone] = statusOf(p.status);
              return {
                key: String(p._id), href: `/people/${p._id}`,
                cells: [
                  <Link key="n" href={`/people/${p._id}`} className="who text-inherit no-underline hover:[&_b]:text-teal"><Avatar name={p.name} /><span className="min-w-0"><b className="truncate">{p.name}</b><span className="block truncate">{p.jobTitle}</span></span></Link>,
                  <span key="i" className="tabular-nums text-muted">{p.staffNo}</span>, p.department, <Badge key="t" tone={STAFF_TONE[p.staffType ?? "full_time"]}>{staffLabel(p.staffType)}</Badge>,
                  managers.get(String(p.managerId)) ?? "—", dshort(p.startDate), <Badge key="s" tone={tone}>{st}</Badge>, null,
                ],
                phone: { title: <span className="flex items-center gap-2.5"><Avatar name={p.name} size={30} />{p.name}</span>, sub: `${p.jobTitle} · ${p.department}`, right: <Badge tone={STAFF_TONE[p.staffType ?? "full_time"]}>{staffLabel(p.staffType)}</Badge> },
              };
            })}
          />
          {pages > 1 ? (
            <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
              <span>Showing {(query.page - 1) * PER + 1}–{Math.min(found, query.page * PER)} of {found}</span>
              <span className="flex gap-1.5">
                {Array.from({ length: pages }, (_, i) => i + 1).map((n) => <Link key={n} href={`${qs({})}${qs({}).includes("?") ? "&" : "?"}page=${n}`} aria-current={n === query.page ? "page" : undefined} className={n === query.page ? "btn bn sm" : "btn bs sm"}>{n}</Link>)}
              </span>
            </nav>
          ) : null}
        </>
      )}
    </>
  );
}
