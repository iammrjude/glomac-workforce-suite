import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { Certificate } from "@workforce/db";
import { Card, Kpi, KpiGrid, PageHead } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { dlong } from "@/lib/time";
import { loadIntern } from "../../load";
import { FinishSteps } from "../../steps";

export const instant = false;
export const metadata: Metadata = { title: "Programme complete" };

/** K7: a finished internship and its certificate. */
export default async function CompletePage({ params }: PageProps<"/interns/[id]/complete">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const { id } = await params;
  const { e, cohort, weeks, signed, att, courses, doneMap } = await loadIntern(ctx, id);
  const cert = e.certificateId ? await Certificate.findById(e.certificateId).lean() : null;
  return (
    <>
      <PageHead title={e.completedAt ? "Programme complete" : "Not complete yet"} sub={`${e.name} · ${cohort?.name ?? ""}`} crumbs={[{ label: "Evaluations and exit", href: "/interns/evaluations" }, { label: e.name }]} actions={<>{cert ? <Link href={`/certificates/${cert._id}`} className="btn bs">Open certificate</Link> : null}<Link href="/hiring/jobs" className="btn bp">Invite to a graduate role</Link></>} />
      <FinishSteps id={id} on="complete" done={doneMap} />
      {e.completedAt ? <div className="note teal"><CircleCheck size={16} aria-hidden className="mt-0.5 flex-none" />All steps done. The certificate was issued on {dlong(e.completedAt)}.</div> : <div className="note">Finish the exit checklist to issue the certificate. <Link href={`/interns/${id}/exit`} className="font-semibold">Go to exit checklist</Link></div>}
      <KpiGrid>
        <Kpi label="Weeks" value={`${Math.min(weeks, signed)} of ${weeks}`} sub="Logbook weeks signed" />
        <Kpi tone="navy" label="Days clocked in" value={att} sub="From the kiosk and app" />
        <Kpi tone="gold" label="Final rating" value={e.evaluation?.overall?.toFixed(1) ?? "—"} sub={e.evaluation?.recommendation ?? "No evaluation yet"} />
        <Kpi tone="green" label="Training" value={courses} sub="Courses completed" />
      </KpiGrid>
      {cert ? (
        <Card title="Certificate" sub={`Issued ${dlong(cert.issuedAt)}`}>
          <div className="rounded-xl border-4 border-navy p-6 text-center">
            <b className="font-display text-[15px] text-navy">{ctx.company.name}</b>
            <p className="mt-2 font-display text-[20px] font-extrabold">Certificate of completion</p>
            <p className="mt-2 text-[18px] font-semibold">{cert.recipientName}</p>
            <p className="mx-auto mt-1 max-w-lg text-[13.5px] text-muted">has completed the {cert.title}{cert.detail ? `, ${cert.detail}` : ""}.</p>
            <code className="mt-3 inline-block text-[12.5px]">{cert.number}</code>
          </div>
        </Card>
      ) : null}
    </>
  );
}
