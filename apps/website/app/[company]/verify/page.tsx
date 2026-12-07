import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CertificateCheck } from "@/components/certificate-check";
import { Wrap } from "@/components/ui";
import { getCompany } from "@/lib/company";

// Every page here reads live company data from MongoDB, so it is allowed to wait for it.
export const instant = false;

export const metadata: Metadata = { title: "Verify a certificate" };

export default async function CompanyVerify({ params, searchParams }: PageProps<"/[company]/verify">) {
  const { company: slug } = await params;
  const c = await getCompany(slug);
  if (!c) notFound();
  const no = (await searchParams).no;
  return (
    <section className="py-10 sm:py-14">
      <Wrap className="flex max-w-190 flex-col gap-6">
        <div><h1 className="font-display text-[32px] font-extrabold">Verify a certificate</h1><p className="mt-2 text-muted">Enter the certificate number printed at the bottom of a {c.name} certificate.</p></div>
        <CertificateCheck number={typeof no === "string" ? no : ""} action={`/${c.slug}/verify`} companyId={String(c._id)} />
      </Wrap>
    </section>
  );
}
