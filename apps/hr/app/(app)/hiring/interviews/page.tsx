import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { Application, Employee, Interview, Job } from "@workforce/db";
import { Avatar, Badge, Empty, PageHead, Tabs } from "@/components/ui";
import { sp } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { tshort } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Interviews" };

function weekBounds(offset: number) {
  const n = new Date(); const d = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + offset * 7);
  return [d, new Date(d.getTime() + 7 * 864e5)] as const;
}

/** F5: interviews by day, with panels and scorecards. */
export default async function InterviewsPage({ searchParams }: PageProps<"/hiring/interviews">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const show = sp((await searchParams).show) || "week";
  const cid = ctx.company._id;
  const [a, b] = show === "next" ? weekBounds(1) : weekBounds(0);
  const filter: Record<string, unknown> = { companyId: cid };
  if (show === "past") filter.at = { $lt: new Date() };
  else if (show === "mine") filter.panel = ctx.employee?._id ?? null;
  else filter.at = { $gte: a, $lt: b };
  if (ctx.role === "manager" && show !== "mine") filter.panel = ctx.employee?._id ?? null;
  const list = await Interview.find(filter).sort({ at: show === "past" ? -1 : 1 }).limit(60).lean();
  const apps = new Map((await Application.find({ _id: { $in: list.map((i) => i.applicationId) } }).select("name jobId").lean()).map((x) => [String(x._id), x]));
  const jobs = new Map((await Job.find({ _id: { $in: [...apps.values()].map((x) => x.jobId) } }).select("title").lean()).map((j) => [String(j._id), j.title]));
  const panel = new Map((await Employee.find({ _id: { $in: list.flatMap((i) => i.panel) } }).select("name").lean()).map((p) => [String(p._id), p.name]));
  const waiting = list.filter((i) => new Date(i.at) < new Date() && i.scorecards.length < Math.max(1, i.panel.length)).length;
  const groups = new Map<string, typeof list>();
  for (const i of list) { const k = new Date(i.at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" }); groups.set(k, [...(groups.get(k) ?? []), i]); }
  const today = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" });
  return (
    <>
      <PageHead title="Interviews" sub={`${list.length} ${show === "past" ? "recent" : show === "next" ? "next week" : "this week"} · ${waiting} scorecard${waiting === 1 ? "" : "s"} waiting`} crumbs={[{ label: "Hiring" }, { label: "Interviews" }]} actions={<Link href="/hiring/pipeline" className="btn bp">Schedule interview</Link>} />
      <Tabs items={[{ label: "This week", href: "/hiring/interviews", on: show === "week" }, { label: "Next week", href: "/hiring/interviews?show=next", on: show === "next" }, { label: "Past", href: "/hiring/interviews?show=past", on: show === "past" }, { label: "My interviews", href: "/hiring/interviews?show=mine", on: show === "mine" }]} />
      {!list.length ? <Empty icon={CalendarDays} title="No interviews here" text="Book interviews by moving a candidate to Interview in the pipeline." /> : (
        <div className="flex flex-col gap-5">
          {[...groups.entries()].map(([day, items]) => (
            <section key={day}>
              <h2 className="mb-2.5 text-[15px]">{day === today ? `Today · ${day}` : day}</h2>
              <ul className="card p-0!">
                {items.map((i) => {
                  const ap = apps.get(String(i.applicationId));
                  const past = new Date(i.at) < new Date();
                  const due = past && i.scorecards.length < Math.max(1, i.panel.length);
                  return (
                    <li key={String(i._id)} className="flex flex-wrap items-center gap-3 border-t border-[#eef0f3] px-4 py-3.5 first:border-t-0 sm:flex-nowrap sm:px-5">
                      <b className="w-12 flex-none text-[14px] tabular-nums">{tshort(i.at)}</b>
                      <Avatar name={ap?.name ?? "?"} size={36} />
                      <span className="min-w-0 flex-1"><Link href={ap ? `/hiring/candidates/${ap._id}` : "#"} className="block truncate text-[14px] font-semibold">{ap?.name ?? "Candidate"}</Link><span className="block truncate text-[12.5px] text-muted">{jobs.get(String(ap?.jobId)) ?? ""} · {i.kind} · {i.place}</span></span>
                      <span className="hidden -space-x-2 md:flex" title={i.panel.map((p) => panel.get(String(p))).join(", ")}>{i.panel.slice(0, 3).map((p) => <Avatar key={String(p)} name={panel.get(String(p)) ?? "?"} size={28} className="ring-2 ring-white" />)}</span>
                      <span className="hidden w-24 text-[12.5px] text-muted lg:block">{i.panel.length} on panel</span>
                      <Badge tone={due ? "gold" : i.scorecards.length ? "teal" : "gray"}>{due ? "Scorecards due" : i.scorecards.length ? `${i.scorecards.length} scorecard${i.scorecards.length === 1 ? "" : "s"}` : "Scheduled"}</Badge>
                      <Link href={`/hiring/interviews/${i._id}`} className="btn bs sm">Scorecard</Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
