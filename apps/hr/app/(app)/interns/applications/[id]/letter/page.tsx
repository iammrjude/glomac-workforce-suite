// apps/hr/app/(app)/interns/applications/[id]/letter/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Application, Employee } from "@workforce/db";
import { CopyButton, PrintButton } from "@/components/client";
import { Badge, LinkBtn, PageHead } from "@/components/ui";
import { idOrNull, naira } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { dlong } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Acceptance letter" };

/** J4: the acceptance letter, with the student's accept link. */
export default async function AcceptanceLetterPage({ params }: PageProps<"/interns/applications/[id]/letter">) {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  const { id } = await params;
  const oid = idOrNull(id);
  const a = oid ? await Application.findOne({ _id: oid, companyId: ctx.company._id, isInternship: true }).lean() : null;
  if (!a?.acceptance?.sentAt) notFound();
  const acc = a.acceptance;
  const mentor = acc.mentorId ? await Employee.findById(acc.mentorId).select("name jobTitle").lean() : null;
  const months = acc.start && acc.end ? Math.max(1, Math.round((new Date(acc.end).getTime() - new Date(acc.start).getTime()) / (30.4 * 864e5))) : 0;
  const link = `${process.env.NEXT_PUBLIC_HR_URL ?? "http://localhost:3000"}/accept/${acc.token}`;
  const scheme = /nysc/i.test(a.internshipType ?? "") ? "National Youth Service Corps (NYSC)" : "Students Industrial Work Experience Scheme (SIWES)";
  return (
    <>
      <div className="no-print"><PageHead title="Acceptance letter" sub={`${a.name}${acc.letterRef ? ` · ${acc.letterRef}` : ""}`} crumbs={[{ label: "Internship applications", href: "/interns/applications" }, { label: a.name, href: `/interns/applications/${id}` }, { label: "Letter" }]} actions={<><LinkBtn href={`/interns/applications/${id}/accept`} icon={Pencil}>Edit</LinkBtn><PrintButton>Download PDF</PrintButton><CopyButton small={false} text={link}>Copy student’s link</CopyButton></>} /></div>
      <div className="no-print flex flex-wrap items-center gap-2 text-[13px]">{acc.acceptedAt ? <Badge tone="teal">Accepted {dlong(acc.acceptedAt)}</Badge> : acc.declinedAt ? <Badge tone="coral">Declined</Badge> : <Badge tone="gold">Waiting for the student</Badge>}<span className="text-muted">We’ve emailed the student this link. If they can’t find it, send it again: <code className="break-all">{link}</code></span></div>
      <article className="card mx-auto w-full max-w-205 p-6! text-[14.5px] leading-relaxed sm:p-10!">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
          <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-[11px] font-display text-[15px] font-extrabold" style={{ background: ctx.company.colors?.highlight ?? "#E9B949", color: ctx.company.colors?.primary ?? "#14213D" }}>{ctx.company.initials}</span><div><b className="block font-display text-[17px] text-navy">{ctx.company.name}</b><span className="text-[12.5px] text-muted">{[ctx.company.address, ctx.company.email].filter(Boolean).join(" · ")}</span></div></div>
          <div className="text-right text-[13px] text-muted">{acc.letterRef ? <div>Ref {acc.letterRef}</div> : null}<div>{dlong(acc.sentAt)}</div></div>
        </header>
        <p className="mt-6">{a.name}<br />{a.course ? `Department of ${a.course}, ` : ""}{a.school}{a.matricNo ? <><br />Matric no. {a.matricNo}</> : null}</p>
        <h2 className="mt-6 text-[17px]!">Acceptance for {scheme}</h2>
        <p className="mt-4">Dear {a.name.split(" ")[0]},</p>
        <p className="mt-3">We are pleased to offer you a place on {ctx.company.name}’s {scheme.replace(/ \(.*\)/, "")} programme{a.letterUploaded ? ", as requested in your school’s letter" : ""}.</p>
        <dl className="my-5 grid gap-x-6 gap-y-2 sm:grid-cols-[160px_1fr]">
          {[["Department", acc.department], ["Mentor", mentor ? `${mentor.name}, ${mentor.jobTitle}` : "—"], ["Dates", `${dlong(acc.start)} – ${dlong(acc.end)}${months ? ` (${months} months)` : ""}`], ["Hours", "Monday – Friday, 8:00 am – 5:00 pm"], ["Stipend", acc.stipend ? `${naira(acc.stipend)} a month` : "None"]].map(([k, v]) => <div key={k} className="contents"><dt className="font-semibold">{k}</dt><dd className="m-0">{v}</dd></div>)}
        </dl>
        <p>You will keep a weekly logbook in the {ctx.company.name.split(" ")[0]} people app. Your mentor signs it each week and your school supervisor can sign it online.</p>
        <p className="mt-3">Please accept this offer using the link we sent you.</p>
        <p className="mt-6">Yours sincerely,</p>
        <p className="mt-1 font-semibold">{ctx.user.name}</p><p className="text-[13px] text-muted">for {ctx.company.name}</p>
      </article>
    </>
  );
}
