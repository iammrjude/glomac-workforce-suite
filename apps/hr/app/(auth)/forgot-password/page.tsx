import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, Smartphone } from "lucide-react";
import { AuthFrame } from "@/components/auth-frame";
import { ForgotForm } from "../forms";

export const instant = false;

export const metadata: Metadata = { title: "Reset your password" };

/** Design D8. */
export default function ForgotPage() {
  return (
    <AuthFrame>
      <span className="mb-4 grid size-11 place-items-center rounded-xl bg-teal-50 text-teal"><KeyRound size={20} aria-hidden /></span>
      <h1>Reset your password</h1>
      <p className="mb-6 mt-1.5 text-sm text-muted">Enter your work email and we’ll send you a link to set a new password.</p>
      <ForgotForm />
      <p className="mt-5 flex items-start gap-2 rounded-[10px] bg-surface px-3.5 py-3 text-[13px] text-muted"><Smartphone size={15} className="mt-px shrink-0" aria-hidden />No work email? Sign in with your phone number and a one-time code instead.</p>
      <p className="mt-5 text-center text-sm"><Link href="/sign-in" className="font-semibold no-underline">Back to sign in</Link></p>
    </AuthFrame>
  );
}
