import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarCheck2, Check } from "lucide-react";
import { ButtonLink, Wrap } from "@/components/ui";

export const metadata: Metadata = { title: "Demo booked" };

async function Heading({ searchParams }: { searchParams: PageProps<"/contact/thanks">["searchParams"] }) {
  const q = await searchParams;
  const name = typeof q.name === "string" ? q.name.slice(0, 40) : "";
  const slot = typeof q.slot === "string" ? q.slot.slice(0, 60) : "";
  return (
    <>
      <h1 className="font-display text-[32px] font-extrabold leading-tight sm:text-[42px]">Thanks{name ? `, ${name}` : ""} — your demo is booked</h1>
      <p className="max-w-[560px] text-lg leading-relaxed text-[#3a4456]">{slot ? `${slot} (Lagos time). ` : ""}We’ll email you a calendar invite and a video link.</p>
    </>
  );
}

export default function Thanks({ searchParams }: PageProps<"/contact/thanks">) {
  return (
    <section className="bg-surface py-14 sm:py-20">
      <Wrap className="flex flex-col items-center gap-5 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-teal-50 text-teal"><CalendarCheck2 size={30} aria-hidden /></span>
        <Suspense fallback={<h1 className="font-display text-[32px] font-extrabold">Your demo is booked</h1>}>
          <Heading searchParams={searchParams} />
        </Suspense>
        <div className="mt-2 w-full max-w-[520px] rounded-[14px] border border-line bg-white p-6 text-left">
          <b className="text-ink">Before the call</b>
          <ul className="mt-3 flex flex-col gap-2.5">
            {["Have a rough count of each type of worker", "Think about who approves leave and payroll today", "Invite your HR or finance lead if you like"].map((t) => <li key={t} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-teal" aria-hidden />{t}</li>)}
          </ul>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/features">Explore features</ButtonLink>
          <ButtonLink href="/" variant="secondary">Back to home</ButtonLink>
        </div>
      </Wrap>
    </section>
  );
}
