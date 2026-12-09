import Link from "next/link";
import { CalendarDays, CalendarPlus, TriangleAlert } from "lucide-react";
import { Employee, LeaveRequest } from "@workforce/db";
import { Avatar, Badge, Card, Empty, LinkBtn, PageHead, Tabs } from "@/components/ui";
import { Submit } from "@/components/client";
import { nowMs, staffLabel } from "@/lib/data";
import { balances } from "@/lib/leave";
import { teamIds } from "@/lib/data";
import type { Ctx } from "@/lib/session";
import { cap, range } from "@/lib/time";
import { decideLeave } from "../approvals/actions";

/** G1: leave requests to decide, with clashes and balances shown. */
export async function LeaveRequests({ ctx, show }: { ctx: Ctx; show: string }) {
  const cid = ctx.company._id;
  const team = await teamIds(ctx);
  const scope = team ? { employeeId: { $in: team } } : {};
  const status = show === "approved" ? "approved" : show === "declined" ? "rejected" : "pending";
  const now = new Date();
  const [list, counts, awayToday] = await Promise.all([
    LeaveRequest.find({ companyId: cid, ...scope, status }).sort(status === "pending" ? { start: 1 } : { decidedAt: -1 }).limit(50).lean(),
    LeaveRequest.countDocuments({ companyId: cid, ...scope, status: "pending" }),
    LeaveRequest.countDocuments({ companyId: cid, ...scope, status: "approved", start: { $lte: now }, end: { $gte: new Date(now.toDateString()) } }),
  ]);
  const people = new Map((await Employee.find({ _id: { $in: list.map((l) => l.employeeId) } }).lean()).map((p) => [String(p._id), p]));
  const overlaps = status === "pending" ? await LeaveRequest.find({ companyId: cid, status: "approved", start: { $lte: new Date(Math.max(...list.map((l) => new Date(l.end).getTime()), 0)) }, end: { $gte: new Date(Math.min(...list.map((l) => new Date(l.start).getTime()), nowMs())) } }).lean() : [];
  const ovPeople = new Map((await Employee.find({ _id: { $in: overlaps.map((o) => o.employeeId) } }).select("name department").lean()).map((p) => [String(p._id), p]));
  const canDecide = ctx.role !== "auditor";
  return (
    <>
      <PageHead
        title="Leave requests"
        sub={`${counts} request${counts === 1 ? "" : "s"} waiting · ${awayToday} ${awayToday === 1 ? "person" : "people"} away today`}
        actions={<><LinkBtn href="/leave/calendar" icon={CalendarDays}>Calendar</LinkBtn>{ctx.role === "owner" || ctx.role === "hr" ? <LinkBtn variant="p" href="/leave/record" icon={CalendarPlus}>Record leave</LinkBtn> : null}</>}
      />
      <Tabs items={[
        { label: "Waiting", href: "/leave", on: status === "pending", count: counts },
        { label: "Approved", href: "/leave?show=approved", on: status === "approved" },
        { label: "Declined", href: "/leave?show=declined", on: status === "rejected" },
        { label: "Attendance", href: "/attendance" },
        { label: "Calendar", href: "/leave/calendar" },
      ]} />
      {!list.length ? <Empty icon={CalendarDays} title={status === "pending" ? "No leave waiting" : "Nothing here yet"} text={status === "pending" ? "New requests show here and in Approvals." : undefined} /> : (
        <div className="flex flex-col gap-3">
          {list.map((l) => {
            const p = people.get(String(l.employeeId));
            const bal = p ? balances(ctx.company, p).find((b) => b.key === l.type) : undefined;
            const clash = overlaps.filter((o) => String(o.employeeId) !== String(l.employeeId) && ovPeople.get(String(o.employeeId))?.department === p?.department && new Date(o.start) <= new Date(l.end) && new Date(o.end) >= new Date(l.start));
            return (
              <article key={String(l._id)} className="card flex flex-col gap-3 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <Avatar name={p?.name ?? "?"} size={42} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2"><Link href={`/people/${l.employeeId}`} className="text-[15px] font-semibold text-ink no-underline hover:text-teal">{p?.name ?? "Former staff"}</Link><span className="text-[13px] text-muted">{p?.jobTitle}</span></div>
                    <p className="mt-0.5 text-[14px]"><b>{cap(l.type)} leave</b> · {l.days} day{l.days === 1 ? "" : "s"} · {range(l.start, l.end)}{status === "pending" && bal?.paid ? <span className="text-muted"> · {Math.max(0, bal.left - l.days)} days left after</span> : null}{p && ["casual"].includes(p.staffType ?? "") ? <span className="text-muted"> · {staffLabel(p.staffType)} worker · no paid leave</span> : null}</p>
                    {l.reason ? <p className="mt-0.5 text-[13px] text-muted">{l.reason}</p> : null}
                    {clash.length ? <p className="mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold text-gold-800"><TriangleAlert size={14} aria-hidden className="mt-0.5 flex-none" />Clashes with {clash.map((c) => `${ovPeople.get(String(c.employeeId))?.name} (${range(c.start, c.end)})`).join(", ")}</p> : null}
                    {status !== "pending" ? <p className="mt-1 text-[12.5px] text-muted">{status === "approved" ? "Approved" : "Declined"} by {l.decidedBy}{l.comment ? ` — “${l.comment}”` : ""}</p> : null}
                  </div>
                </div>
                {status === "pending" && canDecide ? (
                  <form action={decideLeave} className="flex flex-none gap-2 md:justify-end">
                    <input type="hidden" name="id" value={String(l._id)} /><input type="hidden" name="back" value="/leave" />
                    <Submit variant="d" name="decision" value="decline" pending="…" className="flex-1 md:flex-none">Decline</Submit>
                    <Submit name="decision" value="approve" pending="…" className="flex-1 md:flex-none">Approve</Submit>
                  </form>
                ) : status !== "pending" ? <Badge tone={status === "approved" ? "teal" : "coral"}>{status === "approved" ? "Approved" : "Declined"}</Badge> : null}
              </article>
            );
          })}
        </div>
      )}
      {status === "pending" && list.length ? <Card><p className="text-[13px] text-muted">Leave follows your approval chain: {(ctx.company.approvalChains?.find((c) => c.kind === "leave")?.steps ?? ["Line manager", "HR"]).join(" → ")}. Change it in Settings → Staff types and approval chains.</p></Card> : null}
    </>
  );
}
