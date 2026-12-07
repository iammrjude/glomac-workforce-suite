import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { APP_URL } from "@/lib/site";
import { SignUpForm } from "./form";

export const metadata: Metadata = { title: "Start free" };

export default function SignUp() {
  return (
    <div className="flex flex-1 flex-col bg-white lg:flex-row">
      <section className="flex flex-col gap-7 bg-navy px-5 py-8 sm:px-10 sm:py-12 lg:w-[44%] lg:px-14">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Workforce Suite home">
          <span className="grid size-[38px] place-items-center rounded-[10px] bg-gold font-display text-[15px] font-extrabold text-navy">WS</span>
          <b className="font-display text-[17px] font-extrabold text-white">Workforce Suite</b>
        </Link>
        <div className="max-w-[420px] lg:mt-10">
          <h1 className="font-display text-[32px] font-extrabold leading-[1.15] text-white sm:text-[40px]">Start your free workspace</h1>
          <p className="mt-3.5 text-base leading-relaxed text-[#c9d2e3]">Bring HR, leave and payroll into one place for your whole company.</p>
          <ul className="mt-7 flex flex-col gap-3.5">
            {["Set up in about 6 minutes", "Import staff from Excel", "Free help from our Lagos team"].map((t) => (
              <li key={t} className="flex items-center gap-2.5 text-[#e3e8f1]"><span className="grid size-7 place-items-center rounded-lg bg-gold/15 text-gold"><Check size={16} aria-hidden /></span>{t}</li>
            ))}
          </ul>
        </div>
        <p className="mt-auto hidden rounded-[14px] bg-white/5 p-4 text-sm text-[#c9d2e3] lg:block">[Customer quote — add one from a real client once you have it]</p>
      </section>
      <div className="flex flex-1 justify-center px-5 py-10 sm:px-10 sm:py-14 lg:px-16">
        <SignUpForm signInUrl={`${APP_URL}/sign-in`} />
      </div>
    </div>
  );
}
