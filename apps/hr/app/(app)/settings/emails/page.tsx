// apps/hr/app/(app)/settings/emails/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { Note, PageHead } from "@/components/ui";
import { emailEnabled } from "@workforce/email";
import { compose, EMAIL_KINDS, EMAIL_LABEL } from "@/lib/emails";
import { requireRole } from "@/lib/session";
import { sample } from "./sample";

export const instant = false;
export const metadata: Metadata = { title: "Email templates" };

/** P: the emails staff, candidates and supervisors receive. */
export default async function EmailsPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const items = await Promise.all(EMAIL_KINDS.map(async (k) => [k, compose(k, ctx.company, await sample(ctx, k)).subject] as const));
  return (
    <>
      <PageHead title="Email templates" sub="What people receive, in your company’s name and colours" crumbs={[{ label: "Settings" }]} />
      {emailEnabled() ? <Note tone="teal">These emails go out automatically in your company’s name. Replies go to {ctx.company.email || "your company email (add one under Company details)"}.</Note> : <Note tone="gold">Email sending isn’t set up on this server yet (no SMTP settings). Until it is, links are shown on screen (for example after an invitation) and written to the server log.</Note>}
      <div className="grid gap-3 md:grid-cols-2">
        {items.map(([k, subject]) => (
          <Link key={k} href={`/settings/emails/${k}`} className="card flex min-w-0 items-center gap-3 text-inherit no-underline hover:border-[#c3cad5]">
            <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-teal-50 text-teal"><Mail size={18} aria-hidden /></span>
            <span className="min-w-0"><b className="block text-[14.5px]">{EMAIL_LABEL[k]}</b><span className="block truncate text-[13px] text-muted">{subject}</span></span>
          </Link>
        ))}
      </div>
    </>
  );
}
