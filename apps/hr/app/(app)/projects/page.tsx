import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Layers, Plus } from "lucide-react";
import { Employee } from "@workforce/db";
import { Avatar, Badge, Bar, Card, Chips, Empty, LinkBtn, Note, PageHead } from "@/components/ui";
import { sp } from "@/lib/data";
import { getCtx } from "@/lib/session";
import { dshort } from "@/lib/time";
import { loads, PSTATUS, visibleProjects } from "./load";

export const instant = false;
export const metadata: Metadata = { title: "Projects" };

/** I4: projects and who's on them. */
export default async function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  const ctx = await getCtx();
  const f = sp((await searchParams).status);
  const all = await visibleProjects(ctx);
  const list = f ? all.filter((p) => p.status === f) : all;
  const people = new Map((await Employee.find({ companyId: ctx.company._id }).select("name").lean()).map((p) => [String(p._id), p.name]));
  const load = loads(all);
  const over = [...load].filter(([, v]) => v > 100);
  const edit = ["owner", "hr", "manager"].includes(ctx.role);
  const due = (p: (typeof all)[number]) => p.status === "done" ? (p.end ? `Done ${dshort(p.end)}` : "Done") : p.status === "planning" ? (p.start ? `Starts ${dshort(p.start)}` : "Planned") : p.status === "on_hold" ? "Paused" : p.end ? `Due ${dshort(p.end)}` : "No end date";
  return (
    <>
      <PageHead title="Projects and assignments" sub="Who works on what, and how much of their time it takes" actions={edit ? <LinkBtn variant="p" href="/projects/new" icon={Plus}>New project</LinkBtn> : null} />
      {over.length && edit ? <Note tone="coral" icon={AlertTriangle}>{over.map(([id, v]) => `${people.get(id) ?? "Someone"} is booked at ${v}%`).join(" · ")}. Move some of their time so they aren’t overloaded.</Note> : null}
      <Chips label="Status" items={[{ label: "All", href: "/projects", on: !f, n: all.length }, ...Object.entries(PSTATUS).map(([k, [l]]) => ({ label: l, href: `/projects?status=${k}`, on: f === k, n: all.filter((p) => p.status === k).length }))]} />
      {list.length ? (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="grid gap-4 md:grid-cols-2">
            {list.map((p) => {
              const [label, tone] = PSTATUS[p.status ?? "active"]!;
              return (
                <Link key={String(p._id)} href={`/projects/${p._id}`} className="card flex flex-col gap-3 text-inherit no-underline transition hover:border-[#c3cad5]">
                  <div className="flex items-center justify-between gap-2"><Badge tone={tone}>{label}</Badge><span className="text-[12.5px] text-muted">{due(p)}</span></div>
                  <div><h2 className="font-display text-[16px] font-bold">{p.name}</h2><p className="text-[13px] text-muted">{p.departments?.length ? p.departments.join(" · ") : p.client}</p></div>
                  <div className="flex items-center gap-3"><Bar value={p.progress ?? 0} className="flex-1" label={`${p.name} progress`} /><b className="text-[13px] tabular-nums">{p.progress ?? 0}%</b></div>
                  <div className="flex items-center gap-2"><span className="flex -space-x-1.5">{p.members.slice(0, 5).map((m) => <Avatar key={String(m.employeeId)} name={people.get(String(m.employeeId)) ?? "?"} size={30} className="ring-2 ring-white" />)}</span><span className="text-[12.5px] text-muted">{p.members.length} {p.members.length === 1 ? "person" : "people"}</span></div>
                </Link>
              );
            })}
          </div>
          <Card title="Time booked" sub="Share of each person’s working time on live projects">
            {load.size ? <ul className="flex flex-col gap-3">{[...load].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id, v]) => <li key={id} className="flex flex-col gap-1"><span className="flex justify-between text-[13.5px]"><span className="truncate">{people.get(id) ?? "Former staff"}</span><b className={v > 100 ? "text-coral" : ""}>{v}%</b></span><Bar value={Math.min(100, v)} tone={v > 100 ? "coral" : v > 80 ? "gold" : "teal"} label={`${people.get(id)} booked`} /></li>)}</ul> : <p className="text-[14px] text-muted">No one is booked yet.</p>}
          </Card>
        </div>
      ) : <Empty icon={Layers} title={f ? "No projects with this status" : "No projects yet"} text="Projects show who works on what and stop anyone being booked past 100%." action={edit && !f ? <LinkBtn variant="p" href="/projects/new" icon={Plus}>New project</LinkBtn> : null} />}
    </>
  );
}
