import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { connect, User } from "@workforce/db";
import { AuthFrame } from "@/components/auth-frame";
import { nowMs } from "@/lib/data";
import { InviteForm } from "../../forms";

export const instant = false;
export const metadata: Metadata = { title: "Join the owner console" };

async function Body({ params }: { params: PageProps<"/invite/[token]">["params"] }) {
  await connection();
  const { token } = await params;
  await connect();
  const user = token.length > 10 ? await User.findOne({ inviteToken: token, role: "glomac_admin" }).select("name email inviteExpires").lean() : null;
  if (!user || (user.inviteExpires && new Date(user.inviteExpires).getTime() < nowMs())) {
    return <><h1>This invitation has expired</h1><p className="mt-2 text-sm text-muted">Ask the console owner to send you a new one.</p></>;
  }
  return (
    <>
      <h1>Welcome, {user.name.split(" ")[0]}</h1>
      <p className="mb-6 mt-1.5 text-sm text-muted">Set a password for {user.email} to join the Workforce Suite owner console.</p>
      <InviteForm token={token} />
    </>
  );
}

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return <AuthFrame><Suspense fallback={<div className="h-64" />}><Body params={params} /></Suspense></AuthFrame>;
}
