"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CheckBox, Field, Select } from "@/components/form";
import { SubmitButton } from "@/components/submit-button";
import { Note } from "@/components/ui";
import { signUp, type SignUpState } from "./actions";

export function SignUpForm({ signInUrl }: { signInUrl: string }) {
  const [state, action] = useActionState<SignUpState, FormData>(signUp, {});
  const v = state.values ?? {};
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-6">
      <div>
        <h2 className="font-display text-[28px] font-extrabold">Create your account</h2>
        <p className="mt-1.5 text-muted">Already have one? <a href={signInUrl} className="font-semibold text-teal">Sign in</a></p>
      </div>
      <form action={action} className="flex flex-col gap-4" noValidate>
        {state.error ? <Note tone="coral">{state.error}</Note> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name" name="name" required placeholder="Adaeze Nwosu" autoComplete="name" defaultValue={v.name} />
          <Field label="Work email" name="email" type="email" required placeholder="you@company.ng" autoComplete="email" defaultValue={v.email} />
          <Field label="Company name" name="company" required placeholder="Acme Nigeria Ltd" autoComplete="organization" defaultValue={v.company} />
          <Select label="How many people?" name="size" options={["1–10", "11–50", "51–150", "151–500", "501+"]} defaultValue={v.size ?? "11–50"} />
        </div>
        <Field label="Phone number" name="phone" type="tel" placeholder="+234 800 000 0000" autoComplete="tel" hint="We’ll text you a sign-in code." defaultValue={v.phone} />
        <Field label="Choose your workspace address" name="slug" placeholder="acme" hint="Lower-case letters, numbers and dashes. Your careers page will be at this address." pattern="[a-z0-9-]*" defaultValue={v.slug} />
        <CheckBox name="agree" required>I agree to the <Link href="/terms" className="font-semibold text-teal">Terms</Link> and <Link href="/privacy" className="font-semibold text-teal">Privacy notice</Link>.</CheckBox>
        <SubmitButton pendingText="Creating your workspace…">Create my workspace</SubmitButton>
        <p className="text-center text-[12.5px] text-muted">14 days of Medium features free. No card needed.</p>
      </form>
    </div>
  );
}
