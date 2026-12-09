import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, FileCheck2, Send, X } from "lucide-react";
import { Application, Job } from "@workforce/db";
import { Avatar, Badge, Card, cn, KV, LinkBtn } from "@/components/ui";
import { Submit } from "@/components/client";
import { idOrNull, STAGE_LABEL, STAGE_TONE } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { dlong, dshort } from "@/lib/time";
import { moveApplicant } from "../../actions";

const FLOW = ["applied", "screening", "chat", "shortlisted", "accepted", "confirmed"];

/** J2: one internship applicant. */
export async function ApplicantView({ ctx, id }: { ctx: Ctx; id: string }) {
  const oid = idOrNull(id);
  const a = oid ? await Application.findOne({ _id: oid, companyId: ctx.company._id, isInternship: true }).lean() : null;
  if (!a) notFound();
  const job = a.jobId ? await Job.findById(a.jobId).select("title").lean() : null;
  const idx = FLOW.indexOf(a.stage);
  const canEdit = ctx.role === "owner" || ctx.role === "hr";
  const mv = (stage: string, label: string, variant: "s" | "d" = "s", icon?: React.ReactNode) => <form action={moveApplicant}><input type="hidden" name="id" value={String(a._id)} /><input type="hidden" name="stage" value={stage} /><Submit variant={variant} icon={icon}>{label}</Submit></form>;
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-[13px] text-muted"><Link href="/interns/applications" className="text-muted no-underline hover:text-navy">Internship applications</Link> / {a.name}</nav>
      <section className="card flex flex-col gap-4">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={a.name} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h1>{a.name}</h1><Badge tone={STAGE_TONE[a.stage] ?? "gray"}>{STAGE_LABEL[a.stage] ?? a.stage}</Badge></div>
            <p className="mt-1 text-[14px] text-muted">Applied {dshort(a.createdAt as Date)} for {job?.title ?? "an internship"}{a.departmentWanted ? ` · ${a.departmentWanted}` : ""}</p>
            <p className="mt-1 flex flex-wrap gap-x-4 text-[13px] text-muted"><a href={`mailto:${a.email}`}>{a.email}</a>{a.phone ? <span>{a.phone}</span> : null}</p>
          </div>
          {canEdit && a.stage !== "rejected" ? (
            <div className="flex flex-wrap gap-2.5">
              {a.stage !== "confirmed" ? mv("rejected", "Not this time", "d", <X size={16} aria-hidden />) : null}
              {["applied", "screening"].includes(a.stage) ? mv("chat", "Book a chat", "s", <CalendarClock size={16} aria-hidden />) : null}
              {a.acceptance?.sentAt ? <LinkBtn href={`/interns/applications/${a._id}/letter`} icon={FileCheck2}>Acceptance letter</LinkBtn> : null}
              {!a.acceptance?.acceptedAt ? <LinkBtn variant="p" href={`/interns/applications/${a._id}/accept`} icon={Send}>{a.acceptance?.sentAt ? "Edit acceptance" : "Send acceptance letter"}</LinkBtn> : null}
            </div>
          ) : null}
        </div>
        <ol className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" aria-label="Stage">
          {FLOW.map((s, i) => <li key={s} className={cn("rounded-md py-1.5 text-center text-[12px] font-semibold", a.stage === "rejected" ? "bg-[#eef0f3] text-muted" : i < idx ? "bg-teal-50 text-teal" : i === idx ? "bg-navy text-white" : "bg-[#eef0f3] text-muted")}>{STAGE_LABEL[s]}</li>)}
        </ol>
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Student details"><KV items={[["School", a.school], ["Course", a.course], ["Level", a.level], ["Matric number", a.matricNo], ["Internship type", a.internshipType], ["Dates", a.startDate ? `${dshort(a.startDate)} – ${dshort(a.endDate)}${a.durationMonths ? ` · ${a.durationMonths} months` : ""}` : a.durationMonths ? `${a.durationMonths} months` : "—"], ["Department wanted", a.departmentWanted], ["Lives in", a.location]]} /></Card>
          {a.coverNote ? <Card title={`Why ${ctx.company.name.split(" ")[0]}?`}><p className="whitespace-pre-line text-[14px] leading-relaxed">{a.coverNote}</p></Card> : null}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Documents">
            <ul className="list text-[14px]">
              <li className="justify-between"><span><b className="block">Placement letter (IT letter)</b><span className="text-[12.5px] text-muted">{a.school ?? ""}</span></span>{a.letterUploaded ? <Badge tone="teal">Uploaded</Badge> : <Badge tone="coral">Missing</Badge>}</li>
              <li className="justify-between"><span><b className="block">CV</b><span className="text-[12.5px] text-muted">{a.cvName || "Not attached"}</span></span>{a.cvName ? <Badge tone="teal">Received</Badge> : <Badge tone="gray">None</Badge>}</li>
            </ul>
          </Card>
          <Card title="School supervisor">
            {a.supervisor?.name || a.supervisor?.email ? <KV cols={1} items={[["Name", a.supervisor?.name], ["Email", a.supervisor?.email], ["Phone", a.supervisor?.phone]]} /> : <p className="text-[14px] text-muted">Not given yet.</p>}
            {a.acceptance?.acceptedAt ? <p className="mt-3 text-[13px] text-muted">Student accepted {dlong(a.acceptance.acceptedAt)}.{a.schoolConfirmedAt ? ` School confirmed ${dlong(a.schoolConfirmedAt)}.` : " Waiting for the school to confirm."}</p> : null}
            {a.schoolNote ? <p className="mt-2 text-[13px]">School’s note: “{a.schoolNote}”</p> : null}
          </Card>
        </div>
      </div>
    </>
  );
}
