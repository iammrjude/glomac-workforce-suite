import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MailCheck } from "lucide-react";
import { ButtonLink, Note, Wrap } from "@/components/ui";

export const metadata: Metadata = { title: "Check your email" };

async function Details({ searchParams }: { searchParams: PageProps<"/sign-up/done">["searchParams"] }) {
  const q = await searchParams;
  const email = typeof q.email === "string" ? q.email.slice(0, 120) : "";
  const link = process.env.NODE_ENV !== "production" && typeof q.link === "string" && /^https?:\/\//.test(q.link) ? q.link : "";
  return (
    <>
      <p className="max-w-140 text-lg leading-relaxed text-[#3a4456]">We sent a link to <b className="text-ink">{email || "your email"}</b>. Open it to confirm your email and start setting up your workspace.</p>
      <p className="text-sm text-muted">Wrong address? <Link href="/sign-up" className="font-semibold text-teal">Change it</Link>. The link expires in 24 hours.</p>
      {link ? (
        <div className="w-full max-w-140 text-left">
          <Note>Email sending isn’t connected yet, so here is the link (shown on test sites only): <a href={link} className="break-all font-semibold underline">{link}</a></Note>
        </div>
      ) : null}
    </>
  );
}

export default function SignUpDone({ searchParams }: PageProps<"/sign-up/done">) {
  return (
    <section className="bg-surface py-14 sm:py-20">
      <Wrap className="flex flex-col items-center gap-5 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-teal-50 text-teal"><MailCheck size={30} aria-hidden /></span>
        <h1 className="font-display text-[32px] font-extrabold sm:text-[42px]">Check your email</h1>
        <Suspense fallback={null}><Details searchParams={searchParams} /></Suspense>
        <ButtonLink href="/" variant="secondary" className="mt-2">Back to home</ButtonLink>
      </Wrap>
    </section>
  );
}
