import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Users } from "lucide-react";
import { Job } from "@workforce/db";
import { Badge, Wrap, buttonClass } from "@/components/ui";
import { STAFF_TYPE, dateShort, getCompany, shortName } from "@/lib/company";

// Every page here reads live company data from MongoDB, so it is allowed to wait for it.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[company]/careers">): Promise<Metadata> {
  const c = await getCompany((await params).company);
  return { title: c ? `Careers at ${c.name}` : "Careers" };
}

export default async function Careers({ params, searchParams }: PageProps<"/[company]/careers">) {
  const { company: slug } = await params;
  const q = await searchParams;
  const c = await getCompany(slug);
  if (!c) notFound();
  const all = await Job.find({ companyId: c._id, status: "open" }).sort({ closesAt: 1 }).lean();
  const dept = typeof q.department === "string" ? q.department : "";
  const loc = typeof q.location === "string" ? q.location : "";
  const roles = all.filter((j) => !j.isInternship && (!dept || j.department === dept) && (!loc || j.location === loc));
  const placements = all.filter((j) => j.isInternship);
  const depts = [...new Set(all.filter((j) => !j.isInternship).map((j) => j.department).filter(Boolean))];
  const locs = [...new Set(all.filter((j) => !j.isInternship).map((j) => j.location).filter(Boolean))];
  const short = shortName(c.name);
  const select = "h-11 rounded-[10px] border border-[#d5dae1] bg-white px-3 text-[15px]";
  return (
    <>
      <section className="py-12 sm:py-14" style={{ background: c.colors?.primary ?? "#14213D" }}>
        <Wrap className="flex flex-col gap-3">
          <span className="text-[13px] font-bold uppercase tracking-widest" style={{ color: c.colors?.highlight ?? "#E9B949" }}>Careers at {c.name}</span>
          <h1 className="font-display text-[32px] font-extrabold leading-tight text-white sm:text-[42px]">{c.careersHeadline || `Work with ${short}`}</h1>
          <p className="max-w-155 text-[17px] text-[#c9d2e3]">{c.careersIntro || "Explore our open roles and placements."}</p>
        </Wrap>
      </section>
      <section className="py-9 sm:py-10">
        <Wrap className="flex flex-col gap-4">
          <form method="get" className="flex flex-wrap items-center gap-2.5">
            <select name="department" aria-label="Department" defaultValue={dept} className={select}><option value="">All departments</option>{depts.map((d) => <option key={d}>{d}</option>)}</select>
            <select name="location" aria-label="Location" defaultValue={loc} className={select}><option value="">All locations</option>{locs.map((l) => <option key={l}>{l}</option>)}</select>
            <button type="submit" className={buttonClass("secondary")}>Filter</button>
            <span className="ml-auto text-muted" aria-live="polite">{roles.length} open role{roles.length === 1 ? "" : "s"}</span>
          </form>
          {roles.map((j) => <JobRow key={String(j._id)} href={`/${c.slug}/careers/jobs/${j._id}`} title={j.title} dept={j.department} loc={j.location} closes={j.closesAt} type={j.staffType} />)}
          {!roles.length ? <p className="rounded-[14px] border border-line bg-white p-6 text-muted">No open roles match. Try all departments and locations.</p> : null}
          {placements.length ? (
            <>
              <h2 className="mt-8 font-display text-2xl font-extrabold">Internships and placements</h2>
              <p className="max-w-180 text-muted">For SIWES students and NYSC members. You’ll need your school’s placement letter (IT letter) or your NYSC posting letter.</p>
              {placements.map((j) => <JobRow key={String(j._id)} href={`/${c.slug}/careers/internships/${j._id}`} title={j.title} dept={j.department} loc={j.startDate ? `Starts ${dateShort(j.startDate)}` : j.location} closes={j.closesAt} type={j.staffType} />)}
            </>
          ) : null}
          {c.about ? (
            <section id="about" aria-labelledby="about-h" className="mt-8 rounded-[14px] border border-line bg-white p-6 sm:p-8">
              <h2 id="about-h" className="font-display text-2xl font-extrabold">About {short}</h2>
              <p className="mt-3 max-w-190 leading-relaxed text-[#3a4456]">{c.about}</p>
              {c.address ? <p className="mt-3 flex items-center gap-2 text-sm text-muted"><MapPin size={16} aria-hidden />{c.address}</p> : null}
            </section>
          ) : <div id="about" />}
        </Wrap>
      </section>
    </>
  );
}

function JobRow({ href, title, dept, loc, closes, type }: { href: string; title: string; dept?: string | null; loc?: string | null; closes?: Date | null; type?: string | null }) {
  const [label, tone] = STAFF_TYPE[type ?? ""] ?? ["Role", "gray"];
  return (
    <Link href={href} className="flex flex-wrap items-center gap-4 rounded-[14px] border border-line bg-white p-5 transition hover:border-teal sm:p-6">
      <div className="min-w-55 flex-1">
        <h3 className="text-lg font-bold">{title}</h3>
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
          {dept ? <span className="flex items-center gap-1.5"><Users size={15} aria-hidden />{dept}</span> : null}
          {loc ? <span className="flex items-center gap-1.5"><MapPin size={15} aria-hidden />{loc}</span> : null}
          {closes ? <span>Closes {dateShort(closes)}</span> : null}
        </div>
      </div>
      <Badge tone={tone}>{label}</Badge>
      <span className={buttonClass("primary", "md", "h-9 px-4 text-sm")}>Apply</span>
    </Link>
  );
}
