import type { Metadata } from "next";
import Link from "next/link";
import { User } from "@workforce/db";
import { StatePanel } from "@/components/state";
import { sp } from "@/lib/data";
import { getCtx, homeFor, ROLE_LABEL } from "@/lib/session";

export const instant = false;

export const metadata: Metadata = { title: "No access" };

/** Design O6. */
export default async function NoAccess({ searchParams }: PageProps<"/no-access">) {
  const ctx = await getCtx();
  const q = await searchParams;
  const why = sp(q.why);
  const page = sp(q.page);
  const admin = await User.findOne({ companyId: ctx.company._id, role: "hr", status: "active" }).select("name email").lean();
  const adminFirst = admin?.name.split(" ")[0];
  const role = ROLE_LABEL[ctx.role] ?? ctx.role;
  if (why === "read-only") {
    return (
      <StatePanel big="🔒" title="This is a read-only account" text="Auditors can view and download everything they were given access to, but can’t change anything.">
        <Link href={homeFor(ctx.role)} className="btn bp">Back to my dashboard</Link>
      </StatePanel>
    );
  }
  return (
    <StatePanel
      big="403"
      title={page ? `You don’t have access to ${page}` : "You don’t have access to this page"}
      text={why === "no-staff-record"
        ? "This page shows your own staff record, and your account isn’t linked to one yet. Ask HR to link it in Users and roles."
        : `Your role is ${role}. Ask an admin if you need to see this page — they can change your role in Users and roles.`}
    >
      <Link href={homeFor(ctx.role)} className="btn bs">{ctx.role === "manager" ? "Back to my team" : "Back to my home page"}</Link>
      {admin && admin.email !== ctx.user.email ? <a href={`mailto:${admin.email}?subject=${encodeURIComponent("Access to Workforce Suite")}`} className="btn bp">Ask {adminFirst} for access</a> : null}
    </StatePanel>
  );
}
