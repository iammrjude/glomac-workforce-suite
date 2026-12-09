import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, PageHead } from "@/components/ui";
import { EMAIL_KINDS, EMAIL_LABEL, renderEmail, type EmailKind } from "@/lib/emails";
import { requireRole } from "@/lib/session";
import { sample } from "../sample";

export const instant = false;
export const metadata: Metadata = { title: "Email preview" };

/** Preview one email exactly as it will be sent. The preview frame runs no scripts. */
export default async function EmailPreview({ params }: PageProps<"/settings/emails/[kind]">) {
  const ctx = await requireRole(["owner", "hr"]);
  const kind = (await params).kind as EmailKind;
  if (!EMAIL_KINDS.includes(kind)) notFound();
  const m = renderEmail(kind, ctx.company, await sample(ctx, kind));
  return (
    <>
      <PageHead title={EMAIL_LABEL[kind]} sub="Example values are filled in" crumbs={[{ label: "Email templates", href: "/settings/emails" }]} />
      <Card pad={false}>
        <dl className="grid gap-1 border-b border-line px-5 py-4 text-[13.5px] sm:grid-cols-[80px_minmax(0,1fr)]"><dt className="text-muted">Subject</dt><dd className="font-semibold">{m.subject}</dd><dt className="text-muted">From</dt><dd className="wrap-break-word">{m.from}</dd></dl>
        <iframe title={`${EMAIL_LABEL[kind]} preview`} srcDoc={m.html} sandbox="" className="block h-160 w-full border-0 bg-surface" />
      </Card>
    </>
  );
}
