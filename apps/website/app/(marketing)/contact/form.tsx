// apps/website/app/(marketing)/contact/form.tsx
"use client";

import { useActionState, useState } from "react";
import { Field, Select, TextArea } from "@/components/form";
import { SubmitButton } from "@/components/submit-button";
import { Note, cn } from "@/components/ui";
import { bookDemo, type ContactState } from "./actions";
import { SpamGuard } from "@/components/spam-guard";

const TOPICS = ["Payroll and statutory filings", "Hiring and careers page", "Interns, SIWES and NYSC", "Leave and attendance", "Everything", "Security and data protection", "Support with my account"];

export function DemoForm({ slots, topic }: { slots: Array<[string, string]>; topic?: string }) {
  const [state, action] = useActionState<ContactState, FormData>(bookDemo, {});
  const v = state.values ?? {};
  const [slot, setSlot] = useState(v.slot ?? "");
  const [slotAt, setSlotAt] = useState(v.slotAt ?? "");
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <SpamGuard />
      <h2 className="font-display text-2xl font-extrabold">Pick a time</h2>
      {state.error ? <Note tone="coral">{state.error}</Note> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" name="name" required placeholder="Full name" autoComplete="name" defaultValue={v.name} />
        <Field label="Work email" name="email" type="email" required placeholder="you@company.ng" autoComplete="email" defaultValue={v.email} />
        <Field label="Company" name="company" required placeholder="Company name" autoComplete="organization" defaultValue={v.company} />
        <Field label="Phone" name="phone" type="tel" placeholder="+234" autoComplete="tel" defaultValue={v.phone} />
      </div>
      <Select label="What would you like to see?" name="topic" options={TOPICS} defaultValue={v.topic ?? (topic === "security" ? TOPICS[5] : topic === "support" ? TOPICS[6] : TOPICS[0])} />
      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold text-ink">Available times (Lagos time) <span aria-hidden>*</span></legend>
        <input type="hidden" name="slot" value={slot} />
        <input type="hidden" name="slotAt" value={slotAt} />
        <div className="grid gap-2 sm:grid-cols-2">
          {slots.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={slot === label} onClick={() => { setSlot(label); setSlotAt(value); }} className={cn("h-12 rounded-[10px] border px-3 text-sm font-semibold transition", slot === label ? "border-teal bg-teal-50 text-teal-600" : "border-[#d5dae1] bg-white text-ink hover:border-navy")}>{label}</button>
          ))}
        </div>
      </fieldset>
      <TextArea label="Anything else? (optional)" name="message" placeholder="For example: we have 40 casual workers across two warehouses" />
      <SubmitButton pendingText="Booking…">Book my demo</SubmitButton>
    </form>
  );
}
