import type { Metadata } from "next";
import Link from "next/link";
import { Briefcase, ExternalLink, Handshake, Plus, Timer, Users } from "lucide-react";
import { Application, Job, Offer } from "@workforce/db";
import { Badge, Chips, Kpi, KpiGrid, LinkBtn, PageHead, Table } from "@/components/ui";
import { sp, STAFF_TONE, staffLabel } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { dshort } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Job postings" };

const ST: Record<string, [string, string]> = { open: ["Open", "teal"], draft: ["Draft", "gray"], closed: ["Closed", "gray"] };

/** F1: every role being hired for. */
export default async function JobsPage({ searchParams }: PageProps<"/hiring/jobs">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const show = sp((await searchParams).show);
  const cid = ctx.company._id;
  const jobs = await Job.find({ companyId: cid }).sort({ status: -1, closesAt: 1 }).lean();
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const lastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const [counts, thisMonth, prevMonth, offers] = await Promise.all([
    Application.aggregate<{ _id: string; n: number }>([{ $match: { companyId: cid } }, { $group: { _id: "$jobId", n: { $sum: 1 } } }]),
    Application.countDocuments({ companyId: cid, createdAt: { $gte: monthStart } }),
    Application.countDocuments({ companyId: cid, createdAt: { $gte: lastMonth, $lt: monthStart } }),
    Offer.find({ companyId: cid, status: { $in: ["accepted", "declined"] } }).lean(),
  ]);
  const n = new Map(counts.map((c) => [String(c._id), c.n]));
  const hired = await Application.find({ companyId: cid, stage: "hired" }).sort({ updatedAt: -1 }).limit(5).lean();
  const tth = hired.length ? Math.round(hired.reduce((a, h) => a + ((h.updatedAt as Date).getTime() - (h.createdAt as Date).getTime()) / 864e5, 0) / hired.length) : 0;
  const accepted = offers.filter((o) => o.status === "accepted").length;
  const list = show ? jobs.filter((j) => j.status === show) : jobs;
  const open = jobs.filter((j) => j.status === "open");
  const canEdit = ctx.role === "owner" || ctx.role === "hr";
  const site = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002";
  return (
    <>
      <PageHead title="Job postings" sub="Every role you hire for: permanent, contract, casual, interns and NYSC" actions={<><a href={`${site}/${ctx.company.slug}/careers`} target="_blank" rel="noreferrer" className="btn bs"><ExternalLink size={16} aria-hidden />View careers page</a>{canEdit ? <LinkBtn variant="p" href="/hiring/jobs/new" icon={Plus}>New job</LinkBtn> : null}</>} />
      <KpiGrid>
        <Kpi icon={Briefcase} label="Open roles" value={open.length} sub={`${open.reduce((a, j) => a + (j.places ?? 1), 0)} openings in total`} />
        <Kpi icon={Users} tone="navy" label="Applicants this month" value={thisMonth} sub={<>vs last month <span className={thisMonth >= prevMonth ? "up" : "dn"}>{thisMonth >= prevMonth ? "+" : ""}{thisMonth - prevMonth}</span></>} />
        <Kpi icon={Timer} tone="gold" label="Time to hire" value={tth ? `${tth} days` : "—"} sub={`Average for the last ${hired.length || ""} hires`.replace("  ", " ")} />
        <Kpi icon={Handshake} tone="green" label="Offer acceptance" value={offers.length ? `${Math.round((accepted / offers.length) * 100)}%` : "—"} sub={`${accepted} of ${offers.length} offers accepted`} />
      </KpiGrid>
      <Chips items={[{ label: "All", href: "/hiring/jobs", on: !show, n: jobs.length }, ...(["open", "draft", "closed"] as const).map((s) => ({ label: ST[s]![0], href: `/hiring/jobs?show=${s}`, on: show === s, n: jobs.filter((j) => j.status === s).length }))]} />
      <Table
        caption="Job postings"
        cols={[{ label: "Role" }, { label: "Staff type", hide: "md" }, { label: "Openings", num: true, hide: "lg" }, { label: "Applicants" }, { label: "Status" }, { label: "Closes", hide: "md" }, { label: "" }]}
        rows={list.map((j) => {
          const [st, tone] = ST[j.status] ?? ["—", "gray"];
          return {
            key: String(j._id), href: canEdit ? `/hiring/jobs/${j._id}/edit` : `/hiring/pipeline?job=${j._id}`,
            cells: [<span key="t"><Link href={`/hiring/pipeline?job=${j._id}`} className="block font-semibold">{j.title}</Link><span className="text-[12.5px] text-muted">{[j.department, j.location].filter(Boolean).join(" · ")}</span></span>, <Badge key="s" tone={STAFF_TONE[j.staffType ?? "full_time"]}>{staffLabel(j.staffType)}</Badge>, j.places, <Link key="a" href={`/hiring/pipeline?job=${j._id}`}>{n.get(String(j._id)) ?? 0} applicant{n.get(String(j._id)) === 1 ? "" : "s"}</Link>, <Badge key="st" tone={tone}>{st}</Badge>, dshort(j.closesAt), null],
            phone: { title: j.title, sub: `${n.get(String(j._id)) ?? 0} applicants · closes ${dshort(j.closesAt)}`, right: <Badge tone={tone}>{st}</Badge> },
          };
        })}
        empty="No jobs yet. Create your first posting."
      />
    </>
  );
}
