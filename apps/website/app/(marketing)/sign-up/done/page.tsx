// apps/website/app/(marketing)/sign-up/done/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MailCheck, RotateCw } from "lucide-react";
import { emailEnabled } from "@workforce/email";
import { ButtonLink, Note, Wrap } from "@/components/ui";
import { resendSignup } from "../../../(signup)/sign-up/actions";

export const metadata: Metadata = { title: "Check your email" };

async function Details({ searchParams }: { searchParams: PageProps<"/sign-up/done">["searchParams"] }) {
  const q = await searchParams;
  const email = typeof q.email === "string" ? q.email.slice(0, 120) : "";
  const link = !emailEnabled() && process.env.NODE_ENV !== "production" && typeof q.link === "string" && /^https?:\/\//.test(q.link) ? q.link : "";
  const ok = typeof q.ok === "string" ? q.ok.slice(0, 200) : "", err = typeof q.err === "string" ? q.err.slice(0, 200) : "";
  return (
    <>
      <p className="max-w-140 text-lg leading-relaxed text-[#3a4456]">We sent a link to <b className="text-ink">{email || "your email"}</b>. Open it to confirm your email and start setting up your workspace.</p>
      <p className="text-sm text-muted">Wrong address? <Link href="/sign-up" className="font-semibold text-teal">Change it</Link>. The link expires in 24 hours.</p>
      {ok ? <p role="status" className="w-full max-w-140 rounded-[10px] bg-teal-50 px-4 py-3 text-sm text-teal-600">{ok}</p> : null}
      {err ? <p role="alert" className="w-full max-w-140 rounded-[10px] bg-coral-50 px-4 py-3 text-sm text-[#a23f22]">{err}</p> : null}
      {email ? (
        <form action={resendSignup} className="flex flex-col items-center gap-1.5">
          <input type="hidden" name="email" value={email} />
          <button className="inline-flex items-center gap-2 text-sm font-semibold text-teal hover:underline"><RotateCw size={15} aria-hidden />Resend email</button>
          <span className="text-[12.5px] text-muted">Nothing after a few minutes? Check your spam or promotions folder.</span>
        </form>
      ) : null}
      {link ? (
        <div className="w-full max-w-140 text-left">
          <Note>Email sending isn’t set up on this test site (no SMTP settings), so here is the link: <a href={link} className="break-all font-semibold underline">{link}</a></Note>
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
