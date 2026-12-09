import Link from "next/link";
import { Pencil, Plus, UserPlus } from "lucide-react";
import { Application, Employee, Interview, Job, Offer } from "@workforce/db";
import { Avatar, Chips, cn, Empty, LinkBtn, PageHead } from "@/components/ui";
import { CopyButton } from "@/components/client";
import { staffLabel } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { dshort } from "@/lib/time";

const COLS = [["applied", "Applied"], ["screening", "Screening"], ["interview", "Interview"], ["offer", "Offer"], ["hired", "Hired"]] as const;
const days = (d: Date) => `${Math.max(0, Math.floor((Date.now() - d.getTime()) / 864e5))}d`;

/** F3: candidates for one job, by stage. */
export async function Pipeline({ ctx, jobId, more }: { ctx: Ctx; jobId: string; more: string }) {
  const cid = ctx.company._id;
  const jobs = await Job.find({ companyId: cid, status: { $ne: "closed" }, isInternship: { $ne: true } }).sort({ createdAt: -1 }).lean();
  const counts = new Map((await Application.aggregate<{ _id: string; n: number }>([{ $match: { companyId: cid, stage: { $ne: "rejected" } } }, { $group: { _id: "$jobId", n: { $sum: 1 } } }])).map((c) => [String(c._id), c.n]));
  const job = jobs.find((j) => String(j._id) === jobId) ?? [...jobs].sort((x, y) => (counts.get(String(y._id)) ?? 0) - (counts.get(String(x._id)) ?? 0))[0];
  if (!job) return <><PageHead title="Hiring pipeline" /><Empty icon={UserPlus} title="No open jobs" text="Create a job posting to start collecting applicants." action={<LinkBtn variant="p" href="/hiring/jobs/new">New job</LinkBtn>} /></>;
  const apps = await Application.find({ companyId: cid, jobId: job._id, stage: { $ne: "rejected" } }).sort({ createdAt: -1 }).lean();
  const [ivs, offers, manager] = await Promise.all([
    Interview.find({ applicationId: { $in: apps.map((a) => a._id) } }).lean(),
    Offer.find({ applicationId: { $in: apps.map((a) => a._id) } }).lean(),
    job.hiringManagerId ? Employee.findById(job.hiringManagerId).select("name").lean() : null,
  ]);
  const site = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002";
  const link = `${site}/${ctx.company.slug}/careers/jobs/${job._id}`;
  const canEdit = ctx.role !== "auditor";
  const note = (a: (typeof apps)[number]) => {
    const iv = ivs.filter((i) => String(i.applicationId) === String(a._id)).sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime())[0];
    const of = offers.find((o) => String(o.applicationId) === String(a._id));
    if (a.stage === "offer" && of) return of.status === "draft" ? "Waiting for owner sign-off" : of.status === "sent" ? `Offer sent ${dshort(of.sentAt)}` : of.status === "accepted" ? "Accepted" : "Declined";
    if (a.stage === "interview" && iv) return new Date(iv.at) > new Date() ? `${iv.kind} · ${dshort(iv.at)}` : `Done · ${iv.scorecards.length} scorecard${iv.scorecards.length === 1 ? "" : "s"}`;
    return a.source;
  };
  return (
    <>
      <PageHead
        title="Hiring pipeline"
        sub={[job.title, staffLabel(job.staffType), job.salaryRange, manager ? `Hiring manager ${manager.name}` : ""].filter(Boolean).join(" · ")}
        actions={<><CopyButton text={link} small={false}>Copy job link</CopyButton>{ctx.role === "owner" || ctx.role === "hr" ? <LinkBtn href={`/hiring/jobs/${job._id}/edit`} icon={Pencil}>Edit job</LinkBtn> : null}{canEdit ? <LinkBtn variant="p" href={`/hiring/candidates/new?job=${job._id}`} icon={Plus}>Add candidate</LinkBtn> : null}</>}
      />
      <Chips label="Jobs" items={jobs.map((j) => ({ label: j.title, href: `/hiring/pipeline?job=${j._id}`, on: String(j._id) === String(job._id), n: counts.get(String(j._id)) ?? 0 }))} />
      <div className="-mx-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
        <div className="grid min-w-245 grid-cols-5 gap-3">
          {COLS.map(([k, label]) => {
            const list = apps.filter((a) => a.stage === k);
            const shown = more === k ? list : list.slice(0, 5);
            return (
              <section key={k} className="flex min-w-0 flex-col gap-2.5 rounded-[14px] bg-[#eef0f3] p-2.5">
                <h2 className="flex items-center justify-between px-1.5 pt-1 text-[14px]">{label}<span className="text-[13px] font-semibold text-muted">{list.length}</span></h2>
                {shown.map((a) => (
                  <Link key={String(a._id)} href={`/hiring/candidates/${a._id}`} className={cn("block rounded-[11px] border border-line bg-white p-3 text-inherit no-underline shadow-[0_1px_2px_rgb(16_24_40/.04)] hover:border-teal", k === "offer" && "border-l-4 border-l-gold")}>
                    <span className="flex items-center gap-2.5"><Avatar name={a.name} size={30} /><span className="min-w-0 flex-1"><b className="block truncate text-[13.5px] text-ink">{a.name}</b><span className="block truncate text-[12px] text-muted">{note(a)}</span></span></span>
                    <span className="mt-2 flex items-center justify-between text-[11.5px] text-muted"><span>{a.notes?.length ? `${a.notes.length} note${a.notes.length === 1 ? "" : "s"}` : a.cvName ? "CV attached" : ""}</span><span>{days(a.createdAt as Date)}</span></span>
                  </Link>
                ))}
                {list.length > 5 && more !== k ? <Link href={`/hiring/pipeline?job=${job._id}&more=${k}`} scroll={false} className="rounded-lg py-1.5 text-center text-[13px] font-semibold text-muted no-underline hover:bg-white">Show {list.length - 5} more</Link> : null}
                {!list.length ? <p className="px-1.5 pb-2 text-[12.5px] text-muted">No one here yet</p> : null}
              </section>
            );
          })}
        </div>
      </div>
      <p className="text-[12.5px] text-muted md:hidden">Swipe sideways to see every stage.</p>
    </>
  );
}
