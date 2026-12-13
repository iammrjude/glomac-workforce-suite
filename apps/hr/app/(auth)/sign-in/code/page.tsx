// apps/hr/app/(auth)/sign-in/code/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AuthFrame } from "@/components/auth-frame";
import { sp } from "@/lib/data";
import { CodeForm } from "../../forms";

export const instant = false;

export const metadata: Metadata = { title: "Enter your code" };

/** Design M2: enter the one-time code. */
export default async function CodePage({ searchParams }: PageProps<"/sign-in/code">) {
  const q = await searchParams;
  const to = sp(q.to);
  return (
    <AuthFrame>
      <span className="mb-4 grid size-11 place-items-center rounded-xl bg-teal-50 text-teal"><MailCheck size={20} aria-hidden /></span>
      <h1>{sp(q.step) === "2fa" ? "Check your email" : "Enter your code"}</h1>
      <p className="mb-6 mt-1.5 text-sm text-muted">{sp(q.step) === "2fa" ? "Your company asks owners and HR for a second step. " : ""}We emailed a 6-digit code to {to || "you"}. It works for 10 minutes.</p>
      <CodeForm dev={sp(q.dev) || undefined} />
      <p className="mt-6 text-center text-sm"><Link href="/sign-in" className="font-semibold no-underline">Use a different email</Link></p>
    </AuthFrame>
  );
}
