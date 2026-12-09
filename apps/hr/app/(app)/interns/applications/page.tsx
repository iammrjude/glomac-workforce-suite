import type { Metadata } from "next";
import Link from "next/link";
import { Application, Job } from "@workforce/db";
import { Badge, Chips, PageHead, Table, Who } from "@/components/ui";
import { CopyButton } from "@/components/client";
import { sp, STAGE_LABEL, STAGE_TONE } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { InternTabs } from "../tabs";

export const instant = false;
export const metadata: Metadata = { title: "Internship applications" };

const FLOW = ["applied", "screening", "chat", "shortlisted", "accepted", "confirmed"];

/** J1: internship applications, with school details and placement letters. */
export default async function InternApplicationsPage({ searchParams }: PageProps<"/interns/applications">) {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  const q = await searchParams;
  const jobSel = sp(q.job), stage = sp(q.stage), missing = sp(q.missing) === "1";
  const cid = ctx.company._id;
  const jobs = await Job.find({ companyId: cid, isInternship: true, status: { $ne: "closed" } }).lean();
  const counts = new Map((await Application.aggregate<{ _id: string; n: number }>([{ $match: { companyId: cid, isInternship: true } }, { $group: { _id: "$jobId", n: { $sum: 1 } } }])).map((c) => [String(c._id), c.n]));
  const job = jobs.find((j) => String(j._id) === jobSel) ?? [...jobs].sort((a, b) => (counts.get(String(b._id)) ?? 0) - (counts.get(String(a._id)) ?? 0))[0];
  const all = job ? await Application.find({ companyId: cid, isInternship: true, jobId: job._id }).sort({ createdAt: -1 }).lean() : [];
  const list = all.filter((a) => (!stage || a.stage === stage) && (!missing || !a.letterUploaded));
  const site = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002";
  const base = `/interns/applications?job=${job?._id ?? ""}`;
  return (
    <>
      <PageHead title="Internship applications" sub={job ? `${job.title}${job.startDate ? ` · placements start ${new Date(job.startDate).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` : ""} · ${job.places} places` : "No internship postings yet"} actions={job ? <><CopyButton small={false} text={`${site}/${ctx.company.slug}/careers/internships/${job._id}`}>Copy application link</CopyButton><Link href="/hiring/jobs/new" className="btn bp">New placement</Link></> : <Link href="/hiring/jobs/new" className="btn bp">New placement</Link>} />
      <InternTabs on="applications" />
      <Chips label="Placements" items={jobs.map((j) => ({ label: j.title, href: `/interns/applications?job=${j._id}`, on: job && String(j._id) === String(job._id), n: counts.get(String(j._id)) ?? 0 }))} />
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
        {FLOW.map((s) => { const n = all.filter((a) => a.stage === s).length; return <Link key={s} href={`${base}&stage=${stage === s ? "" : s}`} scroll={false} className={`card p-3! text-inherit no-underline hover:border-teal ${stage === s ? "border-teal ring-1 ring-teal" : ""}`}><div className="text-[12px] text-muted">{s === "applied" ? "New" : STAGE_LABEL[s]}</div><b className="font-display text-[22px] text-navy">{n}</b></Link>; })}
      </div>
      <p className="text-[13px] text-muted">Internship applications use the same pipeline as jobs, with student details added: school, course, level, dates and the school’s placement letter.</p>
      <Chips label="Filter" items={[{ label: "All", href: base, on: !stage && !missing, n: all.length }, { label: "Letter missing", href: `${base}&missing=1`, on: missing, n: all.filter((a) => !a.letterUploaded).length }]} />
      <Table
        caption="Applications"
        cols={[{ label: "Applicant" }, { label: "School", hide: "md" }, { label: "Placement", hide: "lg" }, { label: "Department wanted", hide: "lg" }, { label: "Placement letter" }, { label: "Stage" }, { label: "" }]}
        rows={list.map((a) => ({
          key: String(a._id), href: `/interns/applications/${a._id}`,
          cells: [<Who key="w" name={a.name} sub={[a.course, a.level].filter(Boolean).join(" · ")} size={30} />, a.school ?? "—", `${a.internshipType ?? "SIWES"}${a.durationMonths ? ` · ${a.durationMonths} months` : ""}`, a.departmentWanted ?? "—", a.letterUploaded ? <Badge key="l" tone="teal">Uploaded</Badge> : <Badge key="l" tone="coral">Missing</Badge>, <Badge key="s" tone={STAGE_TONE[a.stage] ?? "gray"}>{STAGE_LABEL[a.stage] ?? a.stage}</Badge>, null],
          phone: { title: a.name, sub: `${a.school ?? ""} · ${a.departmentWanted ?? ""}`, right: <Badge tone={STAGE_TONE[a.stage] ?? "gray"}>{STAGE_LABEL[a.stage] ?? a.stage}</Badge> },
        }))}
        empty="No applications here."
      />
    </>
  );
}
