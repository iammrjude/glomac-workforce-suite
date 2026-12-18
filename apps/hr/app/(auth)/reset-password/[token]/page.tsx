// apps/hr/app/(auth)/reset-password/[token]/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { Company, connect, User } from "@workforce/db";
import { hashToken } from "@workforce/db/auth";
import { AuthFrame } from "@/components/auth-frame";
import { ResetForm } from "../../forms";

export const instant = false;

export const metadata: Metadata = { title: "Choose a new password" };

/** Design D9. */
export default async function ResetPage({ params }: PageProps<"/reset-password/[token]">) {
  const { token } = await params;
  await connect();
  const user = await User.findOne({ resetToken: { $in: [hashToken(token), token] }, resetExpires: { $gt: new Date() } }).lean();
  const company = user?.companyId ? await Company.findById(user.companyId).select("name initials colors").lean() : null;
  return (
    <AuthFrame company={company}>
      {user ? (
        <>
          <h1>Choose a new password</h1>
          <p className="mb-6 mt-1.5 text-sm text-muted">For {user.email}</p>
          <ResetForm token={token} />
        </>
      ) : (
        <>
          <h1>This link has expired</h1>
          <p className="mt-1.5 text-sm text-muted">Reset links work for one hour and only once. Ask for a new one.</p>
          <Link href="/forgot-password" className="btn bp mt-6 h-11 w-full">Send a new link</Link>
        </>
      )}
      <p className="mt-5 text-center text-sm"><Link href="/sign-in" className="font-semibold no-underline">Back to sign in</Link></p>
    </AuthFrame>
  );
}
