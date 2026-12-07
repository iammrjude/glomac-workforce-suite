import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, MapPin } from "lucide-react";
import { Company } from "@workforce/db";
import { Badge, CheckList, Wrap } from "@/components/ui";
import { STAFF_TYPE, dateLong, dateShort, getCompany, getOpenJob } from "@/lib/company";
import { InternshipApplyForm } from "../../apply-form";

// Every page here reads live company data from MongoDB, so it is allowed to wait for it.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[company]/careers/internships/[jobId]">): Promise<Metadata> {
  const { company, jobId } = await params;
  const c = await getCompany(company);
  const j = c ? await getOpenJob(String(c._id), jobId) : null;
  return { title: j && c ? `${j.title} · ${c.name}` : "Internship" };
}

export default async function InternshipPage({ params }: PageProps<"/[company]/careers/internships/[jobId]">) {
  const { company: slug, jobId } = await params;
  const c = await getCompany(slug);
  const j = c ? await getOpenJob(String(c._id), jobId) : null;
  if (!c || !j || !j.isInternship) notFound();
  const depts = (await Company.findById(c._id).select("departments").lean())?.departments ?? [];
  const [label, tone] = STAFF_TYPE[j.staffType ?? ""] ?? ["Intern", "gold"];
  const end = j.startDate && j.durationMonths ? new Date(new Date(j.startDate).setMonth(new Date(j.startDate).getMonth() + j.durationMonths, 0)) : null;
  return (
    <section className="py-8 sm:py-12">
      <Wrap className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-8">
        <div className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          <Link href={`/${c.slug}/careers`} className="text-sm font-semibold text-teal">← All roles</Link>
          <h1 className="font-display text-[30px] font-extrabold leading-tight sm:text-[36px]">{j.title}</h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            <Badge tone={tone}>{label}</Badge>
            {j.durationMonths ? <span className="flex items-center gap-1.5"><Clock size={15} aria-hidden />{j.durationMonths} months</span> : null}
            {j.location ? <span className="flex items-center gap-1.5"><MapPin size={15} aria-hidden />{j.location}</span> : null}
          </div>
          {j.description ? <p className="leading-relaxed text-[#3a4456]">{j.description}</p> : null}
          <div className="rounded-[14px] border border-line bg-white p-5">
            <h2 className="text-[17px] font-bold">What you get</h2>
            <CheckList className="mt-3" items={[j.salaryRange, "A mentor and a weekly logbook your school can sign online", "Your school’s forms completed on time, and a certificate at the end"].filter((x): x is string => Boolean(x))} />
          </div>
          <dl className="grid grid-cols-2 gap-4 rounded-[14px] border border-line bg-white p-5">
            {j.startDate ? <div><dt className="text-[12.5px] text-muted">Dates</dt><dd className="font-semibold">{dateShort(j.startDate)}{end ? ` – ${dateShort(end)}` : ""}</dd></div> : null}
            <div><dt className="text-[12.5px] text-muted">Places</dt><dd className="font-semibold">{j.places}</dd></div>
            {j.closesAt ? <div><dt className="text-[12.5px] text-muted">Closes</dt><dd className="font-semibold">{dateLong(j.closesAt)}</dd></div> : null}
            <div><dt className="text-[12.5px] text-muted">You’ll need</dt><dd className="font-semibold">{j.requirements?.at(-1) ?? "Your school’s IT letter"}</dd></div>
          </dl>
        </div>
        <div className="rounded-[14px] border border-line bg-white p-5 sm:p-8">
          <h2 className="font-display text-2xl font-extrabold">Apply for an internship</h2>
          <p className="mb-4 mt-1 text-muted">Takes about 5 minutes.</p>
          <InternshipApplyForm slug={c.slug} jobId={String(j._id)} companyName={c.name} departments={depts} durationMonths={j.durationMonths ?? 6} />
        </div>
      </Wrap>
    </section>
  );
}
