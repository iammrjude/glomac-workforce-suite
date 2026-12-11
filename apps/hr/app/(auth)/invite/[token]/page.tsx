import type { Metadata } from "next";
import Link from "next/link";
import { Company, connect, User } from "@workforce/db";
import { formatDate } from "@workforce/ui";
import { AuthFrame } from "@/components/auth-frame";
import { ROLE_LABEL } from "@/lib/session";
import { InviteForm } from "../../forms";

export const instant = false;

export const metadata: Metadata = { title: "Accept invitation" };

/** Design D10: someone accepts an invitation (also used by a new owner after signing up on the website). */
export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  await connect();
  const user = await User.findOne({ inviteToken: token, status: "invited", role: { $ne: "glomac_admin" }, companyId: { $ne: null } }).lean();
  const company = user?.companyId ? await Company.findById(user.companyId).select("name initials colors").lean() : null;
  const expired = user?.inviteExpires ? new Date(user.inviteExpires) < new Date() : false;
  const expires = user?.inviteExpires ?? (user ? new Date(new Date(user.createdAt as unknown as string).getTime() + 7 * 864e5) : null);
  return (
    <AuthFrame company={company}>
      {user && company && !expired ? (
        <>
          <span className="mb-4 grid size-12 place-items-center rounded-xl bg-brand-highlight font-display text-base font-extrabold text-brand">{company.initials}</span>
          <h1>Welcome to {company.name}</h1>
          <p className="mb-6 mt-1.5 text-sm text-muted">
            {user.role === "owner" ? "You created this workspace. " : `${user.invitedBy || "Your HR team"} invited you as `}
            {user.role !== "owner" ? <b className="text-ink">{ROLE_LABEL[user.role]}</b> : null}
            {user.role !== "owner" ? ". " : ""}Confirm your details to activate your account.
          </p>
          <InviteForm token={token} name={user.name} email={user.email} />
          {expires ? <p className="mt-5 text-center text-[12.5px] text-muted">This invitation expires on {formatDate(expires, "long")}.</p> : null}
        </>
      ) : (
        <>
          <h1>{expired ? "This invitation has expired" : "This invitation can’t be used"}</h1>
          <p className="mt-1.5 text-sm text-muted">It may have been used already. Ask your HR team to send a new one, or sign in if your account is active.</p>
          <Link href="/sign-in" className="btn bp mt-6 h-11 w-full">Go to sign in</Link>
        </>
      )}
    </AuthFrame>
  );
}
