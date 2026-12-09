import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Application, Employee, Job, Offer } from "@workforce/db";
import { Avatar, Badge, Card, cn, Empty, PageHead } from "@/components/ui";
import { PrintButton, Submit } from "@/components/client";
import { naira, sp, staffLabel } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { dlong, dshort } from "@/lib/time";
import { approveOffer } from "../../approvals/actions";
import { answerOffer } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Offer letters" };

const ST: Record<string, [string, string]> = { draft: ["Awaiting owner", "gold"], sent: ["Sent", "navy"], accepted: ["Accepted", "teal"], declined: ["Declined", "coral"] };

/** F7: offers made, sent and accepted, with the letter. */
export default async function OffersPage({ searchParams }: PageProps<"/hiring/offers">) {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  const selId = sp((await searchParams).sel);
  const offers = await Offer.find({ companyId: ctx.company._id }).sort({ updatedAt: -1 }).limit(60).lean();
  const apps = new Map((await Application.find({ _id: { $in: offers.map((o) => o.applicationId) } }).lean()).map((a) => [String(a._id), a]));
  const jobs = new Map((await Job.find({ _id: { $in: [...apps.values()].map((a) => a.jobId) } }).lean()).map((j) => [String(j._id), j]));
  const sel = offers.find((o) => String(o._id) === selId) ?? offers[0];
  const sa = sel ? apps.get(String(sel.applicationId)) : undefined;
  const sj = sa ? jobs.get(String(sa.jobId)) : undefined;
  const hrName = sel?.preparedBy || ctx.user.name;
  const manager = sj?.hiringManagerId ? await Employee.findById(sj.hiringManagerId).select("name").lean() : null;
  const annual = ctx.company.leaveTypes?.find((t) => t.key === "annual")?.days ?? 20;
  return (
    <>
      <PageHead title="Offer letters" sub="Offers made, sent and accepted" crumbs={[{ label: "Hiring" }, { label: "Offer letters" }]} actions={<Link href="/hiring/pipeline" className="btn bp">New offer</Link>} />
      {!offers.length ? <Empty icon={FileText} title="No offers yet" text="Make an offer from a candidate’s profile once they’ve been interviewed." /> : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <Card pad={false} className={cn(selId && "max-xl:hidden")}>
            <ul>
              {offers.map((o) => {
                const a = apps.get(String(o.applicationId)); const j = a ? jobs.get(String(a.jobId)) : undefined; const [st, tone] = ST[o.status] ?? ["—", "gray"];
                return (
                  <li key={String(o._id)}><Link href={`/hiring/offers?sel=${o._id}`} scroll={false} className={cn("flex items-center gap-3 border-t border-[#eef0f3] px-4 py-3.5 text-inherit no-underline first:border-t-0 hover:bg-surface", sel && String(sel._id) === String(o._id) && "bg-teal-50/60")}>
                    <Avatar name={a?.name ?? "?"} size={36} />
                    <span className="min-w-0 flex-1"><b className="block truncate text-[14px]">{a?.name}</b><span className="block truncate text-[12.5px] text-muted">{j?.title}</span></span>
                    <span className="hidden text-right text-[13px] sm:block"><b className="block tabular-nums">{naira(o.salary)}</b><span className="text-muted">{o.startDate ? dshort(o.startDate) : "—"}</span></span>
                    <Badge tone={tone}>{o.status === "sent" ? `Sent ${dshort(o.sentAt)}` : st}</Badge>
                  </Link></li>
                );
              })}
            </ul>
          </Card>
          {sel && sa ? (
            <div className="flex min-w-0 flex-col gap-3">
              <Link href="/hiring/offers" className="text-[13px] font-semibold no-underline xl:hidden">← All offers</Link>
              <div className="flex flex-wrap items-center justify-between gap-2"><h2>{sa.name}</h2><Badge tone={ST[sel.status]?.[1] ?? "gray"}>{ST[sel.status]?.[0]}</Badge></div>
              <article className="card p-6! text-[14px] leading-relaxed sm:p-8!">
                <div className="mb-6 flex items-center justify-between gap-3 border-b border-line pb-4"><span className="flex items-center gap-2.5"><span className="grid size-9 place-items-center rounded-lg font-display text-[13px] font-extrabold" style={{ background: ctx.company.colors?.highlight ?? "#E9B949", color: ctx.company.colors?.primary ?? "#14213D" }}>{ctx.company.initials}</span><b className="font-display">{ctx.company.name}</b></span><span className="text-[13px] text-muted">{dlong(sel.updatedAt as Date)}</span></div>
                <p>Dear {sa.name.split(" ")[0]},</p>
                <p className="mt-3">We are pleased to offer you the role of <b>{sj?.title?.replace(/\s+—.*$/, "") ?? "the role"}</b>{sj?.staffType && sj.staffType !== "full_time" ? ` on a ${staffLabel(sj.staffType).toLowerCase()} basis` : ""}, starting on <b>{dlong(sel.startDate)}</b>, at a gross monthly pay of <b>{naira(sel.salary)}</b>.</p>
                <p className="mt-3">{sel.probationMonths ? `Your first ${sel.probationMonths} months are a probation period. ` : ""}You will be entitled to {annual} days of annual leave and pension contributions{manager ? `, and you will report to ${manager.name}` : ""}.</p>
                {sel.respondBy ? <p className="mt-3">Please accept this offer by {dlong(sel.respondBy)}.</p> : null}
                <p className="mt-6">Yours sincerely,</p>
                <p className="mt-1 font-semibold">{hrName}</p><p className="text-[13px] text-muted">for {ctx.company.name}</p>
              </article>
              <div className="no-print flex flex-wrap justify-end gap-2.5">
                <Link href={`/hiring/candidates/${sa._id}#offer`} className="btn bs">Edit</Link>
                <PrintButton>PDF</PrintButton>
                {ctx.role === "owner" && sel.status === "draft" ? <form action={approveOffer}><input type="hidden" name="id" value={String(sel._id)} /><input type="hidden" name="back" value={`/hiring/offers?sel=${sel._id}`} /><Submit>Approve and send</Submit></form> : sel.status === "draft" ? <span className="btn bs" aria-disabled="true">Send once approved</span> : null}
                {sel.status === "sent" && ctx.role !== "auditor" ? <form action={answerOffer} className="flex gap-2.5"><input type="hidden" name="id" value={String(sel._id)} /><Submit variant="d" name="answer" value="declined">They declined</Submit><Submit name="answer" value="accepted">They accepted</Submit></form> : null}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}
