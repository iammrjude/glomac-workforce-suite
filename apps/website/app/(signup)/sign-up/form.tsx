// apps/website/app/(signup)/sign-up/form.tsx
"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { CheckBox, Field, Select } from "@/components/form";
import { SubmitButton } from "@/components/submit-button";
import { Note } from "@/components/ui";
import { signUp, type SignUpState } from "./actions";
import { SpamGuard } from "@/components/spam-guard";

/** Turns any text into a web-address name: "Acme Nigeria Ltd" → "acme-nigeria-ltd". */
function toSlug(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 40);
}

const SITE = (process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002").replace(/^https?:\/\//, "").replace(/\/+$/, "");

export function SignUpForm({ signInUrl }: { signInUrl: string }) {
  const [state, action] = useActionState<SignUpState, FormData>(signUp, {});
  const v = state.values ?? {};
  // Company name and web address are kept in state so they never change after a failed submit.
  const [company, setCompany] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const shownSlug = slug.replace(/-+$/, "") || "your-company";
  return (
    <div className="flex w-full max-w-140 flex-col gap-6">
      <div>
        <h2 className="font-display text-[28px] font-extrabold">Create your account</h2>
        <p className="mt-1.5 text-muted">Already have one? <a href={signInUrl} className="font-semibold text-teal">Sign in</a></p>
      </div>
      <form action={action} className="flex flex-col gap-4" noValidate>
      <SpamGuard />
        {state.error ? <Note tone="coral">{state.error}</Note> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name" name="name" required placeholder="Adaeze Nwosu" autoComplete="name" defaultValue={v.name} />
          <Field label="Work email" name="email" type="email" required placeholder="you@company.ng" autoComplete="email" defaultValue={v.email} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="f-company" className="text-[13px] font-semibold text-ink">Company name<span aria-hidden> *</span></label>
            <input id="f-company" name="company" required placeholder="Acme Nigeria Ltd" autoComplete="organization" value={company}
              onChange={(e) => { setCompany(e.target.value); if (!slugEdited) setSlug(toSlug(e.target.value)); }}
              className="h-11 w-full rounded-[10px] border border-[#d5dae1] bg-white px-3 text-[15px] text-ink outline-none transition placeholder:text-[#8a93a3] focus:border-teal focus:ring-2 focus:ring-teal/20" />
          </div>
          <Select label="How many people?" name="size" options={["1–10", "11–50", "51–150", "151–500", "501+"]} defaultValue={v.size ?? "11–50"} />
        </div>
        <Field label="Phone number" name="phone" type="tel" placeholder="+234 800 000 0000" autoComplete="tel" hint="We’ll text you a sign-in code." defaultValue={v.phone} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="f-slug" className="text-[13px] font-semibold text-ink">Choose your workspace address</label>
          <div className="flex h-11 items-stretch overflow-hidden rounded-[10px] border border-[#d5dae1] bg-white transition focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/20">
            <span className="flex shrink-0 items-center border-r border-line bg-surface px-3 text-[14px] text-muted">{SITE}/</span>
            <input id="f-slug" name="slug" placeholder="acme" autoComplete="off" spellCheck={false} value={slug} aria-describedby="f-slug-hint"
              onChange={(e) => { setSlug(toSlug(e.target.value)); setSlugEdited(true); }}
              className="min-w-0 flex-1 px-3 text-[15px] text-ink outline-none placeholder:text-[#8a93a3]" />
          </div>
          <p id="f-slug-hint" className="text-[12.5px] text-muted">A short web link name, not your office address. Your careers page will be at <b className="break-all font-semibold text-ink">{SITE}/{shownSlug}/careers</b></p>
        </div>
        <CheckBox name="agree" required>I agree to the <Link href="/terms" className="font-semibold text-teal">Terms</Link> and <Link href="/privacy" className="font-semibold text-teal">Privacy notice</Link>.</CheckBox>
        <SubmitButton pendingText="Creating your workspace…">Create my workspace</SubmitButton>
        <p className="text-center text-[12.5px] text-muted">14 days of Medium features free. No card needed.</p>
      </form>
    </div>
  );
}
