import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFrame } from "@/components/auth-frame";
import { sp } from "@/lib/data";
import { SignInForm } from "../forms";

export const instant = false;
export const metadata: Metadata = { title: "Sign in" };

async function Notices({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const q = await searchParams;
  return sp(q.expired) ? <p role="status" className="mb-4 rounded-[10px] bg-gold-50 px-3.5 py-3 text-sm text-[#5e4508]">Your session ended. Please sign in again.</p> : null;
}

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AuthFrame>
      <h1>Sign in to the owner console</h1>
      <p className="mb-6 mt-1.5 text-sm text-muted">Only Glomac team accounts can sign in here. Client companies use the HR app.</p>
      <Suspense fallback={null}><Notices searchParams={searchParams} /></Suspense>
      <SignInForm />
      <p className="mt-6 text-center text-[12.5px] text-muted">Forgotten your password? Ask the console owner to send you a new invitation.</p>
    </AuthFrame>
  );
}
