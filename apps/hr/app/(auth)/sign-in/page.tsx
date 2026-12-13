// apps/hr/app/(auth)/sign-in/page.tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { getSession, homeFor } from "@/lib/session";
import { sp } from "@/lib/data";
import { SignInForm } from "../forms";

export const instant = false;

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const q = await searchParams;
  const session = await getSession();
  if (session?.cid && !sp(q.expired)) redirect(homeFor(session.role));
  const ok = sp(q.ok);
  return (
    <AuthFrame>
      <h1>Sign in</h1>
      <p className="mb-6 mt-1.5 text-sm text-muted">Use your work email.</p>
      {ok ? <p role="status" className="mb-4 rounded-[10px] bg-teal-50 px-3.5 py-3 text-sm text-teal-600">{ok}</p> : null}
      {sp(q.expired) ? <p role="status" className="mb-4 rounded-[10px] bg-gold-50 px-3.5 py-3 text-sm text-[#5e4508]">Your session ended. Please sign in again.</p> : null}
      <SignInForm />
      <p className="mt-6 text-center text-[12.5px] text-muted">New here? Ask HR to send you an invitation.</p>
    </AuthFrame>
  );
}
