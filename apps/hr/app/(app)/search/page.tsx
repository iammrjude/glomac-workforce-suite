import type { Metadata } from "next";
import Link from "next/link";
import { Briefcase, FileText, GraduationCap, Layers, Megaphone, Search, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Announcement, Application, Course, Employee, Job, Project } from "@workforce/db";
import { Card, Empty, PageHead } from "@/components/ui";
import { sp, staffLabel, visibleEmployeeFilter } from "@/lib/data";
import { getCtx } from "@/lib/session";

export const instant = false;
export const metadata: Metadata = { title: "Search" };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
type Hit = { href: string; title: string; sub?: string };

/** The top-bar search: people, documents, jobs, candidates, courses, projects and announcements — only what this person may see. */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const ctx = await getCtx();
  const q = sp((await searchParams).q).trim().slice(0, 60);
  const admin = ["owner", "hr", "auditor"].includes(ctx.role);
  const cid = ctx.company._id;
  const groups: Array<{ label: string; icon: LucideIcon; hits: Hit[] }> = [];
  if (q.length >= 2) {
    const r = new RegExp(esc(q), "i");
    const people = await Employee.find({ $and: [visibleEmployeeFilter(ctx), { $or: [{ name: r }, { jobTitle: r }, { staffNo: r }, { email: r }, { department: r }] }] }).sort({ status: 1, name: 1 }).limit(12).select("name jobTitle department staffType status").lean();
    const docs = await Employee.find({ $and: [visibleEmployeeFilter(ctx), { "documents.name": r }] }).limit(10).select("name documents").lean();
    const [jobs, cands, courses, projects, news] = await Promise.all([
      admin || ctx.role === "manager" ? Job.find({ companyId: cid, title: r }).limit(6).select("title department status").lean() : Promise.resolve([]),
      admin ? Application.find({ companyId: cid, $or: [{ name: r }, { email: r }] }).limit(8).select("name stage isInternship").lean() : Promise.resolve([]),
      Course.find({ companyId: cid, title: r }).limit(6).select("title category").lean(),
      admin || ctx.role === "manager" ? Project.find({ companyId: cid, name: r }).limit(6).select("name status").lean() : Promise.resolve([]),
      Announcement.find({ companyId: cid, $or: [{ title: r }, { body: r }] }).sort({ createdAt: -1 }).limit(6).select("title author").lean(),
    ]);
    const self = String(ctx.employee?._id ?? "");
    groups.push(
      { label: "People", icon: UserRound, hits: people.map((p) => ({ href: admin || ctx.role === "manager" ? `/people/${p._id}` : String(p._id) === self ? "/me/profile" : "#", title: p.name, sub: [p.jobTitle, p.department, staffLabel(p.staffType), p.status === "exited" ? "Left" : ""].filter(Boolean).join(" · ") })) },
      { label: "Documents", icon: FileText, hits: docs.flatMap((d) => d.documents.filter((x) => r.test(x.name ?? "")).map((x) => ({ href: String(d._id) === self ? "/me/documents" : `/people/${d._id}`, title: x.name ?? "", sub: d.name })) ).slice(0, 10) },
      { label: "Jobs", icon: Briefcase, hits: jobs.map((j) => ({ href: `/hiring/jobs/${j._id}/edit`, title: j.title, sub: [j.department, j.status].filter(Boolean).join(" · ") })) },
      { label: "Candidates", icon: UserRound, hits: cands.map((a) => ({ href: a.isInternship ? `/interns/applications/${a._id}` : `/hiring/candidates/${a._id}`, title: a.name, sub: `${a.isInternship ? "Internship" : "Job"} applicant · ${a.stage}` })) },
      { label: "Training", icon: GraduationCap, hits: courses.map((c) => ({ href: admin ? `/training/${c._id}` : "/me/training", title: c.title, sub: c.category ?? undefined })) },
      { label: "Projects", icon: Layers, hits: projects.map((p) => ({ href: `/projects/${p._id}`, title: p.name, sub: p.status ?? undefined })) },
      { label: "Announcements", icon: Megaphone, hits: news.map((n) => ({ href: "/announcements", title: n.title, sub: n.author ?? undefined })) },
    );
  }
  const found = groups.filter((g) => g.hits.length);
  return (
    <>
      <PageHead title="Search" sub={q ? `Results for “${q}”` : "People, documents, jobs, training and more"} />
      <form role="search" className="relative max-w-2xl" action="/search">
        <label htmlFor="sq" className="sr-only">Search</label>
        <Search size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" aria-hidden />
        <input id="sq" name="q" defaultValue={q} placeholder="Search people, requests, documents" className="inp h-12 pl-11! text-[15px]" autoFocus={!q} />
      </form>
      {q.length === 1 ? <p className="text-muted">Type at least two letters.</p> : null}
      {q.length >= 2 && !found.length ? <Empty icon={Search} title={`Nothing matches “${q}”`} text="Check the spelling, or try a first name, job title or staff ID." /> : null}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {found.map((g) => (
          <Card key={g.label} title={g.label} pad={false}>
            <ul>{g.hits.map((h, i) => {
              const inner = <span className="flex items-center gap-3 px-5 py-3"><g.icon size={17} className="shrink-0 text-muted" aria-hidden /><span className="min-w-0"><b className="block truncate text-[14px]">{h.title}</b>{h.sub ? <span className="block truncate text-[12.5px] text-muted">{h.sub}</span> : null}</span></span>;
              return <li key={i} className="border-t border-[#eef0f3] first:border-0">{h.href === "#" ? inner : <Link href={h.href} className="block text-inherit no-underline hover:bg-surface">{inner}</Link>}</li>;
            })}</ul>
          </Card>
        ))}
      </div>
    </>
  );
}
