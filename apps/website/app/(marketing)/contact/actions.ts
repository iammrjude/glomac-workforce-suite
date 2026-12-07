"use server";

import { redirect } from "next/navigation";
import { Lead } from "@workforce/db";
import { EMAIL_RE, db, str } from "@/lib/db";

export type ContactState = { error?: string; values?: Record<string, string> };

export async function bookDemo(_prev: ContactState, fd: FormData): Promise<ContactState> {
  const values = Object.fromEntries(["name", "email", "company", "phone", "topic", "slot", "message"].map((k) => [k, str(fd, k, k === "message" ? 2000 : 200)]));
  if (!values.name || !values.company) return { error: "Please add your name and company.", values };
  if (!EMAIL_RE.test(values.email ?? "")) return { error: "Please enter a valid work email.", values };
  if (!values.slot) return { error: "Please pick a time for the call.", values };
  await db();
  await Lead.create({ name: values.name, email: values.email!.toLowerCase(), phone: values.phone, company: values.company, message: [values.topic, values.message].filter(Boolean).join(" — "), kind: "demo", preferredDate: values.slot });
  // TODO: email a calendar invite and video link once email sending is connected.
  const q = new URLSearchParams({ name: values.name!.split(" ")[0]!, slot: values.slot! });
  redirect(`/contact/thanks?${q}`);
}
