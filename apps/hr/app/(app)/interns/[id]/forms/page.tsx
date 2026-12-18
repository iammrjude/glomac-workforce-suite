// apps/hr/app/(app)/interns/[id]/forms/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge, Card, PageHead } from "@/components/ui";
import { CopyButton, Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { dshort } from "@/lib/time";
import { renewSupervisorLink, signForm } from "../../actions";
import { loadIntern } from "../../load";
import { FinishSteps } from "../../steps";
import { supervisorLinkLive } from "@workforce/db";

export const instant = false;
export const metadata: Metadata = { title: "School and ITF forms" };

/** K4: forms the school needs, signed by the company in the app and by the school from its link. */
export default async function FormsPage({ params }: PageProps<"/interns/[id]/forms">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const { id } = await params;
  const { e, doneMap } = await loadIntern(ctx, id);
  const link = e.supervisor?.token ? `${process.env.NEXT_PUBLIC_HR_URL ?? "http://localhost:3000"}/supervisor/${e.supervisor.token}` : "";
  const admin = ctx.role === "owner" || ctx.role === "hr";
  /* Supervisor links stop working 30 days after the programme ends. */
  const live = supervisorLinkLive({ validUntil: e.supervisor?.validUntil, endDate: e.endDate });
  return (
    <>
      <PageHead title="School and ITF forms" sub={`${e.name} · ${e.school || "School not set"}`} crumbs={[{ label: "Evaluations and exit", href: "/interns/evaluations" }, { label: e.name }]} actions={<>{link && live ? <CopyButton small={false} text={link}>Copy supervisor’s link</CopyButton> : null}{admin && e.supervisor?.email ? <form action={renewSupervisorLink}><input type="hidden" name="id" value={String(e._id)} /><Submit variant="s">{live ? "Send a fresh link" : "Link expired: send a fresh one"}</Submit></form> : null}<Link href={`/interns/${id}/exit`} className="btn bp">Next: exit checklist<ArrowRight size={16} aria-hidden /></Link></>} />
      <FinishSteps id={id} on="forms" done={doneMap} />
      <Card title="Forms for the school" sub="Signed in the app. The school supervisor signs from their secure link.">
        {e.forms?.length ? (
          <ul className="list">
            {e.forms.map((f, i) => (
              <li key={i} className="flex-wrap justify-between gap-3">
                <span className="min-w-0"><b className="block text-[14px]">{f.name}</b><span className="text-[12.5px] text-muted">{f.detail}</span></span>
                <span className="flex flex-wrap items-center gap-2 text-[12.5px]">
                  {f.uploaded ? <Badge tone="teal">Complete</Badge> : <>
                    {f.companySignedAt ? <Badge tone="teal">{ctx.company.name.split(" ")[0]} signed {dshort(f.companySignedAt)}</Badge> : admin ? <form action={signForm}><input type="hidden" name="id" value={id} /><input type="hidden" name="i" value={i} /><Submit small>Sign for {ctx.company.name.split(" ")[0]}</Submit></form> : <Badge tone="gray">Company to sign</Badge>}
                    {f.schoolSignedAt ? <Badge tone="teal">School signed {dshort(f.schoolSignedAt)}</Badge> : <Badge tone="gold">Waiting for {e.supervisor?.name ?? "the school"}</Badge>}
                  </>}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="text-[14px] text-muted">No forms listed for this intern.</p>}
      </Card>
      {link ? <p className="text-[13px] text-muted">{e.supervisor?.name ?? "The supervisor"} is emailed when a form is signed. Their link, if they need it again: <code className="break-all">{link}</code></p> : null}
    </>
  );
}
