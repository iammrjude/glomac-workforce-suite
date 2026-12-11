import type { Metadata } from "next";
import Link from "next/link";
import { StatePanel } from "@/components/state";
import { getCtx, homeFor, ROLE_LABEL } from "@/lib/session";

export const instant = false;
export const metadata: Metadata = { title: "No access" };

export default async function NoAccess() {
  const ctx = await getCtx();
  return (
    <StatePanel big="403" title="Your role can’t open this page" text={`You’re signed in as ${ctx.user.name} (${ROLE_LABEL[ctx.role]}). Ask the console owner if you need more access.`}>
      <Link href={homeFor(ctx.role)} className="btn bp">Go to my start page</Link>
    </StatePanel>
  );
}
