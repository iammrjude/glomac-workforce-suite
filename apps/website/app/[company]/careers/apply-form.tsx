// apps/website/app/[company]/careers/apply-form.tsx
"use client";

import { useActionState } from "react";
import { CheckBox, Field, FileField, Select, TextArea } from "@/components/form";
import { SubmitButton } from "@/components/submit-button";
import { Note } from "@/components/ui";
import { apply, type ApplyState } from "./actions";
import { SpamGuard } from "@/components/spam-guard";

type Props = { slug: string; jobId: string; companyName: string; departments?: string[]; durationMonths?: number };

export function JobApplyForm({ slug, jobId, companyName }: Props) {
  const [state, action] = useActionState<ApplyState, FormData>(apply.bind(null, slug, jobId, false), {});
  const v = state.values ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <SpamGuard />
      {state.error ? <Note tone="coral">{state.error}</Note> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" name="name" required placeholder="Your full name" autoComplete="name" defaultValue={v.name} />
        <Field label="Email" name="email" type="email" required placeholder="you@example.com" autoComplete="email" defaultValue={v.email} />
        <Field label="Phone" name="phone" type="tel" placeholder="+234" autoComplete="tel" defaultValue={v.phone} />
        <Field label="Current city" name="city" placeholder="e.g. Surulere, Lagos" defaultValue={v.city} />
        <Field label="Most recent employer or school" name="employer" defaultValue={v.employer} />
        <Field label="Years of experience" name="experience" type="number" min={0} max={60} inputMode="numeric" defaultValue={v.experience} />
      </div>
      <Select label="Do you live in Lagos or can you relocate?" name="relocate" options={[["", "Choose an answer"], "I live in Lagos", "I can relocate", "I can’t relocate"]} defaultValue={v.relocate ?? ""} />
      <TextArea label="Why are you a good fit?" name="cover" />
      <FileField label="CV / résumé (PDF or Word)" name="cv" required accept=".pdf,.doc,.docx" hint="Up to 5 MB" />
      <CheckBox name="agree" required>I agree that {companyName} may keep my application for 12 months.</CheckBox>
      <SubmitButton pendingText="Sending…">Submit application</SubmitButton>
    </form>
  );
}

export function InternshipApplyForm({ slug, jobId, companyName, departments = [], durationMonths = 6 }: Props) {
  const [state, action] = useActionState<ApplyState, FormData>(apply.bind(null, slug, jobId, true), {});
  const v = state.values ?? {};
  const h3 = "font-display text-lg font-bold text-navy";
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <SpamGuard />
      {state.error ? <Note tone="coral">{state.error}</Note> : null}
      <fieldset className="flex flex-col gap-4"><legend className={h3}>About you</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" name="name" required placeholder="Your full name" autoComplete="name" defaultValue={v.name} />
          <Field label="Email" name="email" type="email" required placeholder="you@example.com" autoComplete="email" defaultValue={v.email} />
          <Field label="Phone" name="phone" type="tel" required placeholder="+234" autoComplete="tel" defaultValue={v.phone} />
          <Field label="Where you live" name="city" placeholder="e.g. Surulere, Lagos" defaultValue={v.city} />
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-4"><legend className={h3}>Your school</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="School" name="school" required placeholder="e.g. University of Ilorin" defaultValue={v.school} />
          <Field label="Course" name="course" required placeholder="e.g. Mass Communication" defaultValue={v.course} />
          <Select label="Level" name="level" required options={["100 level", "200 level", "300 level", "400 level", "500 level", "ND 1", "ND 2", "HND 1", "HND 2"]} defaultValue={v.level ?? "300 level"} />
          <Field label="Matric number" name="matricNo" required placeholder="e.g. 21/66MC045" defaultValue={v.matricNo} />
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-4"><legend className={h3}>Your placement</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Internship type" name="internshipType" required options={["SIWES (industrial training)", "NYSC", "Graduate trainee", "Other internship"]} defaultValue={v.internshipType} />
          <Select label="How long?" name="duration" required options={[["3", "3 months"], ["4", "4 months"], ["6", "6 months"], ["12", "12 months"]]} defaultValue={v.duration ?? String(durationMonths)} />
          <Field label="Start date" name="startDate" type="date" required hint="From your school letter" defaultValue={v.startDate} />
          <Select label="Department you’d like" name="department" options={departments.length ? departments : ["Any department"]} defaultValue={v.department} />
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-4"><legend className={h3}>School supervisor</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Supervisor’s name" name="supervisorName" placeholder="e.g. Dr. M. Abdulkadir" defaultValue={v.supervisorName} />
          <Field label="Supervisor’s email" name="supervisorEmail" type="email" placeholder="They’ll confirm your placement" defaultValue={v.supervisorEmail} />
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <FileField label="Placement letter (IT letter)" name="letter" required accept=".pdf,image/*" hint="PDF or photo, up to 5 MB" />
        <FileField label="CV" name="cv" accept=".pdf,.doc,.docx" hint="PDF or Word, up to 5 MB" />
      </div>
      <TextArea label={`Why do you want to do your internship at ${companyName}?`} name="cover" />
      <CheckBox name="agree" required>I agree that {companyName} may keep my application for 12 months and contact my school to confirm my placement.</CheckBox>
      <SubmitButton pendingText="Sending…">Submit application</SubmitButton>
    </form>
  );
}
