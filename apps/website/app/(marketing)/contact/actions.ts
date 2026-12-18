// apps/website/app/(marketing)/contact/actions.ts
"use server";

import { redirect } from "next/navigation";
import { Lead, platformSettings } from "@workforce/db";
import { calendarInvite, fromAddress, lagosDateTime, PLATFORM_BRAND, queueEmail } from "@workforce/email";
import { EMAIL_RE, db, str } from "@/lib/db";
import { spamProblem } from "@/lib/spam";

export type ContactState = { error?: string; values?: Record<string, string> };

export async function bookDemo(_prev: ContactState, fd: FormData): Promise<ContactState> {
  const values = Object.fromEntries(["name", "email", "company", "phone", "topic", "slot", "slotAt", "message"].map((k) => [k, str(fd, k, k === "message" ? 2000 : 200)]));
  if (!values.name || !values.company) return { error: "Please add your name and company.", values };
  if (!EMAIL_RE.test(values.email ?? "")) return { error: "Please enter a valid work email.", values };
  if (!values.slot) return { error: "Please pick a time for the call.", values };
  await db();
  const spam = await spamProblem(fd, "demo");
  if (spam) return { error: spam, values };
  const lead = await Lead.create({ name: values.name, email: values.email!.toLowerCase(), phone: values.phone, company: values.company, message: [values.topic, values.message].filter(Boolean).join(" — "), kind: "demo", preferredDate: values.slot });
  // W10: email a calendar invite. DEMO_MEETING_URL (optional) is your Google Meet or Zoom link for demos.
  // slotAt is the exact time of the chosen slot; it must be in the next few weeks
  const at = new Date(values.slotAt ?? "");
  if (!Number.isNaN(at.getTime()) && at.getTime() > Date.now() && at.getTime() < Date.now() + 60 * 864e5) {
    const meet = /^https:\/\//.test(process.env.DEMO_MEETING_URL ?? "") ? process.env.DEMO_MEETING_URL! : "";
    const sales = (await platformSettings()).business?.salesEmail ?? "";
    const organizer = EMAIL_RE.test(sales) && !sales.endsWith(".example") ? sales : fromAddress().address;
    const ics = calendarInvite({ uid: `demo-${lead._id}@workforcesuite`, start: at, minutes: 30, title: "Workforce Suite demo with Glomac", description: `A 30-minute demo for ${values.company}.${meet ? ` Join: ${meet}` : " We’ll send the video link before the call."}`, location: meet || "Video call", url: meet || undefined, organizer: { name: "Glomac · Workforce Suite", email: organizer }, attendee: { name: values.name, email: values.email!.toLowerCase() } });
    await queueEmail({ to: values.email!, kind: "demo", platform: true, brand: PLATFORM_BRAND, ics, dedupeKey: `demo:${lead._id}`, data: { first: values.name!.split(" ")[0], when: lagosDateTime(at), link: meet || undefined } }, { now: true });
  }
  const q = new URLSearchParams({ name: values.name!.split(" ")[0]!, slot: values.slot! });
  redirect(`/contact/thanks?${q}`);
}
