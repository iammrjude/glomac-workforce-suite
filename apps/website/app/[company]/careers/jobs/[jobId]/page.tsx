import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Users } from "lucide-react";
import { Badge, CheckList, Wrap } from "@/components/ui";
import { STAFF_TYPE, dateLong, getCompany, getOpenJob } from "@/lib/company";
import { JobApplyForm } from "../../apply-form";

// Every page here reads live company data from MongoDB, so it is allowed to wait for it.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[company]/careers/jobs/[jobId]">): Promise<Metadata> {
  const { company, jobId } = await params;
  const c = await getCompany(company);
  const j = c ? await getOpenJob(String(c._id), jobId) : null;
  return { title: j && c ? `${j.title} · ${c.name}` : "Job" };
}

export default async function JobPage({ params }: PageProps<"/[company]/careers/jobs/[jobId]">) {
  const { company: slug, jobId } = await params;
  const c = await getCompany(slug);
  const j = c ? await getOpenJob(String(c._id), jobId) : null;
  if (!c || !j || j.isInternship) notFound();
  const [label, tone] = STAFF_TYPE[j.staffType ?? ""] ?? ["Role", "gray"];
  return (
    <section className="py-8 sm:py-12">
      <Wrap className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-8">
        <div className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          <Link href={`/${c.slug}/careers`} className="text-sm font-semibold text-teal">← All roles</Link>
          <h1 className="font-display text-[30px] font-extrabold leading-tight sm:text-[36px]">{j.title}</h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            <Badge tone={tone}>{label}</Badge>
            {j.department ? <span className="flex items-center gap-1.5"><Users size={15} aria-hidden />{j.department}</span> : null}
            {j.location ? <span className="flex items-center gap-1.5"><MapPin size={15} aria-hidden />{j.location}</span> : null}
          </div>
          {j.description ? <p className="leading-relaxed text-[#3a4456]">{j.description}</p> : null}
          {j.requirements?.length ? <div className="rounded-[14px] border border-line bg-white p-5"><h2 className="text-[17px] font-bold">What you need</h2><CheckList items={j.requirements} className="mt-3" /></div> : null}
          <dl className="grid grid-cols-2 gap-4 rounded-[14px] border border-line bg-white p-5">
            {j.salaryRange ? <div><dt className="text-[12.5px] text-muted">Pay</dt><dd className="font-semibold">{j.salaryRange}</dd></div> : null}
            {j.closesAt ? <div><dt className="text-[12.5px] text-muted">Closes</dt><dd className="font-semibold">{dateLong(j.closesAt)}</dd></div> : null}
          </dl>
        </div>
        <div className="rounded-[14px] border border-line bg-white p-5 sm:p-8">
          <h2 className="mb-4 font-display text-2xl font-extrabold">Apply for this role</h2>
          <JobApplyForm slug={c.slug} jobId={String(j._id)} companyName={c.name} />
        </div>
      </Wrap>
    </section>
  );
}
