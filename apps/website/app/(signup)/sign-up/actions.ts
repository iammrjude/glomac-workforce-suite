"use server";

import { redirect } from "next/navigation";
import { createCompanyWithOwner } from "@workforce/db";
import { EMAIL_RE, db, str } from "@/lib/db";

export type SignUpState = { error?: string; values?: Record<string, string> };

export async function signUp(_prev: SignUpState, fd: FormData): Promise<SignUpState> {
  const values = Object.fromEntries(["name", "email", "company", "size", "phone", "slug"].map((k) => [k, str(fd, k, 120)]));
  // Same rule as the form: lower-case, and anything that isn't a letter or number becomes one dash.
  values.slug = (values.slug ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  if ((values.name ?? "").length < 2) return { error: "Please add your name.", values };
  if (!EMAIL_RE.test(values.email ?? "")) return { error: "Please enter a valid work email.", values };
  if ((values.company ?? "").length < 2) return { error: "Please add your company name.", values };
  if (fd.get("agree") !== "on") return { error: "Please agree to the Terms and Privacy notice.", values };
  let token: string | undefined;
  try {
    await db();
    const res = await createCompanyWithOwner({ companyName: values.company!, name: values.name!, email: values.email!, phone: values.phone, size: values.size, slug: values.slug || undefined });
    token = res.inviteToken;
  } catch (e) {
    return { error: e instanceof Error && /already exists/.test(e.message) ? e.message : "We couldn’t create your workspace just now. Please try again in a minute.", values };
  }
  const link = `${process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:3000"}/invite/${token}`;
  // TODO: send this link by email once email sending is connected.
  console.info(`[sign-up] confirmation link for ${values.email}: ${link}`);
  const q = new URLSearchParams({ email: values.email! });
  if (process.env.NODE_ENV !== "production") q.set("link", link);
  redirect(`/sign-up/done?${q}`);
}
