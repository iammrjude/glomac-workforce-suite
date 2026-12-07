import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Wrap, buttonClass } from "@/components/ui";
import { getCompany, shortName } from "@/lib/company";

// Every page here reads live company data from MongoDB, so it is allowed to wait for it.
export const instant = false;

export const metadata: Metadata = { title: "Application received" };

export default async function Applied({ params, searchParams }: PageProps<"/[company]/careers/applied">) {
  const { company: slug } = await params;
  const q = await searchParams;
  const c = await getCompany(slug);
  if (!c) notFound();
  const ref = typeof q.ref === "string" ? q.ref.slice(0, 40) : "";
  const role = typeof q.role === "string" ? q.role.slice(0, 120) : "";
  const intern = q.kind === "internship";
  const short = shortName(c.name);
  return (
    <section className="py-14 sm:py-20">
      <Wrap className="flex max-w-170 flex-col items-center gap-5 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-teal-50 text-teal"><CheckCircle2 size={32} aria-hidden /></span>
        <h1 className="font-display text-[32px] font-extrabold sm:text-[40px]">Application received</h1>
        <p className="text-lg leading-relaxed text-[#3a4456]">Thanks for applying{role ? <> for <b className="text-ink">{role}</b></> : null}. {intern ? `${short}’s HR team will check your placement letter and reply by email.` : `The ${short} hiring team will review your application and contact you by email.`}</p>
        {intern ? (
          <ol className="w-full rounded-[14px] border border-line bg-white p-6 text-left">
            <li className="mb-1 font-bold">What happens next</li>
            {["HR checks your school letter and dates", "Shortlisted students get a short chat", "If accepted, you and your school supervisor get an acceptance letter"].map((t, i) => <li key={t} className="mt-2 flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-gold">{i + 1}</span>{t}</li>)}
          </ol>
        ) : null}
        <p className="text-sm text-muted">{ref ? `Reference ${ref} · ` : ""}We usually reply within 10 working days.</p>
        <Link href={`/${c.slug}/careers`} className={buttonClass("secondary")}>See other roles</Link>
      </Wrap>
    </section>
  );
}
