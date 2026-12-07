import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CertificateCheck } from "@/components/certificate-check";
import { PageHero, Wrap } from "@/components/ui";

export const metadata: Metadata = { title: "Verify a certificate" };

async function Result({ searchParams }: { searchParams: PageProps<"/verify">["searchParams"] }) {
  await connection();
  const no = (await searchParams).no;
  return <CertificateCheck number={typeof no === "string" ? no : ""} action="/verify" />;
}

export default function Verify({ searchParams }: PageProps<"/verify">) {
  return (
    <>
      <PageHero eyebrow="Verify a certificate" title="Is this certificate genuine?" lead="Enter the certificate number printed at the bottom of a Workforce Suite training or internship certificate." />
      <section className="py-10 sm:py-14 lg:pb-[88px]">
        <Wrap className="max-w-[760px]">
          <Suspense fallback={<p className="text-muted">Loading…</p>}>
            <Result searchParams={searchParams} />
          </Suspense>
        </Wrap>
      </section>
    </>
  );
}
