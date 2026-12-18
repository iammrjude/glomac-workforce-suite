// apps/hr/app/(app)/people/[id]/view.tsx
import Link from "next/link";
import type { Types } from "mongoose";
import { notFound } from "next/navigation";
import { KeyRound, Mail, MessageSquare, Pencil, UserX } from "lucide-react";
import { AuditLog, Certificate, Checklist, Course, Employee, Goal, LeaveRequest, Payslip, Project, Review, ReviewCycle, User } from "@workforce/db";
import { Avatar, Badge, Bar, Card, KV, LinkBtn, Table, Tabs } from "@/components/ui";
import { ConfirmSubmit, CopyButton, Submit } from "@/components/client";
import { idOrNull, naira, STAFF_TONE, staffLabel, statusOf, visibleEmployeeFilter } from "@/lib/data";
import { balances } from "@/lib/leave";
import type { Ctx } from "@/lib/session";
import { cap, dlong, dshort, period, range } from "@/lib/time";
import { inviteToApp, removeAppAccess, resetPin } from "../actions";

const TABS = ["overview", "job", "leave", "reviews", "training", "projects", "documents", "history"] as const;
const LABEL: Record<string, string> = { overview: "Overview", job: "Job and pay", leave: "Leave", reviews: "Reviews", training: "Training", projects: "Projects", documents: "Documents", history: "History" };

function tenure(d?: Date | null) {
  if (!d) return "";
  const m = Math.max(0, (new Date().getFullYear() - new Date(d).getFullYear()) * 12 + new Date().getMonth() - new Date(d).getMonth());
  return `${Math.floor(m / 12) ? `${Math.floor(m / 12)} year${Math.floor(m / 12) === 1 ? "" : "s"} ` : ""}${m % 12} month${m % 12 === 1 ? "" : "s"}`;
}

/** E2: one person's record. */
export async function Profile({ ctx, id, tab }: { ctx: Ctx; id: string; tab: string }) {
  const oid = idOrNull(id);
  const e = oid ? await Employee.findOne({ $and: [visibleEmployeeFilter(ctx), { _id: oid }] }).lean() : null;
  if (!e) notFound();
  const t = (TABS as readonly string[]).includes(tab) ? tab : "overview";
  const cid = ctx.company._id;
  const canEdit = ctx.role === "owner" || ctx.role === "hr";
  const seePay = canEdit || ctx.role === "auditor";
  const [manager, user, lastSlip, projects, lastReview, certs] = await Promise.all([
    e.managerId ? Employee.findById(e.managerId).select("name").lean() : null,
    User.findOne({ employeeId: e._id }).lean(),
    seePay ? Payslip.findOne({ employeeId: e._id }).sort({ period: -1 }).lean() : null,
    Project.find({ companyId: cid, "members.employeeId": e._id }).lean(),
    Review.findOne({ companyId: cid, employeeId: e._id, kind: "manager", status: "submitted" }).sort({ submittedAt: -1 }).lean(),
    Certificate.find({ companyId: cid, employeeId: e._id }).sort({ issuedAt: -1 }).lean(),
  ]);
  const [st, stTone] = statusOf(e.status);
  const bal = balances(ctx.company, e).filter((b) => b.paid).slice(0, 4);
  const base = `/people/${e._id}`;
  const inviteLink = user?.status === "invited" && user.inviteToken ? `${process.env.NEXT_PUBLIC_HR_URL ?? "http://localhost:3000"}/invite/${user.inviteToken}` : "";

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-[13px] text-muted"><Link href="/people" className="text-muted no-underline hover:text-navy">Employees</Link> / {e.name}</nav>
      <section className="card flex flex-wrap items-start gap-4">
        <Avatar name={e.name} size={64} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h1>{e.name}</h1><Badge tone={STAFF_TONE[e.staffType ?? "full_time"]}>{staffLabel(e.staffType)}</Badge><Badge tone={stTone}>{st}</Badge></div>
          <p className="mt-1 text-[14px] text-muted">{[e.jobTitle, e.department, e.staffNo].filter(Boolean).join(" · ")}</p>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted"><span>{e.location}</span>{e.email ? <span>{e.email}</span> : null}{manager ? <span>Reports to {manager.name}</span> : null}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <LinkBtn href="/messages" icon={MessageSquare}>Message</LinkBtn>
          {canEdit ? <LinkBtn variant="p" href={`${base}/edit`} icon={Pencil}>Edit profile</LinkBtn> : null}
        </div>
      </section>
      <Tabs items={TABS.map((k) => ({ label: LABEL[k]!, href: k === "overview" ? base : `${base}?tab=${k}`, on: t === k }))} />

      {t === "overview" ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <Card title="Employment" action={canEdit ? <Link href={`${base}/edit`}>Edit</Link> : undefined}>
              <KV items={[
                ["Start date", e.startDate ? `${dlong(e.startDate)} · ${tenure(e.startDate)}` : "—"],
                ["Contract", e.endDate ? `${staffLabel(e.staffType)} · ends ${dlong(e.endDate)}` : `Permanent, ${staffLabel(e.staffType).toLowerCase()}`],
                ...(seePay ? [["Monthly gross", naira(e.monthlyGross)], [`Net pay${lastSlip ? ` (${period(lastSlip.period).split(" ")[0]})` : ""}`, lastSlip ? naira(lastSlip.net) : "—"], ["Pension (PFA)", e.pfa || "—"], ["Bank", e.bankName ? `${e.bankName} · ****${e.accountLast4}` : "—"]] as Array<[string, string]> : []),
              ]} />
            </Card>
            <Card title="Personal" action={canEdit ? <Link href={`${base}/edit`}>Edit</Link> : undefined}>
              <KV items={[["Date of birth", e.dateOfBirth ? dlong(e.dateOfBirth) : "—"], ["Phone", e.phone || "—"], ["Home address", e.address || "—"], ["Next of kin", e.emergencyContact || "—"], ...(e.school ? [["School", e.school], ["Course", e.course || "—"]] as Array<[string, string]> : [])]} />
            </Card>
            <Card title="Projects" action={<Link href="/projects">All projects</Link>}>
              {projects.length ? <ul className="list">{projects.map((p) => { const m = p.members.find((x) => String(x.employeeId) === String(e._id)); return <li key={String(p._id)} className="justify-between"><span><Link href={`/projects/${p._id}`} className="block text-[14px] font-semibold">{p.name}</Link><span className="text-[12.5px] text-muted">{m?.role}</span></span><span className="text-[13px] text-muted">{m?.percent ?? 0}% of time</span></li>; })}</ul> : <p className="text-[14px] text-muted">Not on any projects.</p>}
            </Card>
          </div>
          <div className="flex min-w-0 flex-col gap-5">
            <Card title="Leave balance" action={<Link href={`${base}?tab=leave`}>History</Link>}>
              <ul className="flex flex-col gap-3.5">{bal.map((b) => <li key={b.key}><div className="mb-1 flex justify-between text-[13.5px]"><span>{b.name}</span><span className="text-muted">{b.left} of {b.days} days left</span></div><Bar value={b.days ? (b.left / b.days) * 100 : 0} label={b.name} /></li>)}</ul>
            </Card>
            <Card title="Latest review">
              {lastReview?.overall ? <><div className="flex items-baseline gap-2"><span className="font-display text-[34px] font-extrabold text-navy">{lastReview.overall.toFixed(1)}</span><span className="text-[13px] text-muted">by {lastReview.reviewer}</span></div></> : <p className="text-[14px] text-muted">No finished reviews yet.</p>}
            </Card>
            <Card title="Certificates" action={<Link href={`${base}?tab=training`}>View all</Link>}>
              {certs.length ? <ul className="list">{certs.slice(0, 3).map((c) => <li key={String(c._id)} className="justify-between"><Link href={`/certificates/${c._id}`} className="text-[14px] font-semibold">{c.title}</Link><span className="text-[12.5px] text-muted">{dshort(c.issuedAt)}</span></li>)}</ul> : <p className="text-[14px] text-muted">None yet.</p>}
            </Card>
            {canEdit ? (
              <Card title="App access">
                {user ? (
                  <>
                    <p className="text-[14px]"><Badge tone={user.status === "active" ? "teal" : user.status === "invited" ? "gold" : "gray"}>{cap(user.status)}</Badge> <span className="ml-1 text-muted">{cap(user.role)} · {user.email}</span></p>
                    {inviteLink ? <div className="mt-3 flex flex-col gap-2"><span className="text-[12.5px] text-muted">Invitation link (send it to them; it works for 7 days):</span><code className="break-all rounded-lg bg-surface px-3 py-2 text-[12px]">{inviteLink}</code><CopyButton text={inviteLink}>Copy invitation link</CopyButton></div> : null}
                    {user.status !== "disabled" && user.role !== "owner" ? <form action={removeAppAccess} className="mt-3"><input type="hidden" name="id" value={String(e._id)} /><ConfirmSubmit message={`Switch off ${e.name}’s app access? They won’t be able to sign in.`}><UserX size={14} aria-hidden />Switch off access</ConfirmSubmit></form> : null}
                  </>
                ) : e.email ? (
                  <form action={inviteToApp} className="flex flex-col gap-3">
                    <input type="hidden" name="id" value={String(e._id)} />
                    <p className="text-[14px] text-muted">{e.name.split(" ")[0]} can’t sign in yet.</p>
                    <div className="field"><label htmlFor="role">Role</label><select id="role" name="role" className="inp" defaultValue={["intern", "nysc", "apprentice"].includes(e.staffType ?? "") ? "intern" : "employee"}><option value="employee">Staff Member</option><option value="intern">Intern</option><option value="manager">Line Manager</option><option value="finance">Finance Officer</option><option value="hr">HR Officer</option><option value="auditor">Auditor (read only)</option></select></div>
                    <Submit small icon={<Mail size={14} aria-hidden />}>Create invitation</Submit>
                  </form>
                ) : <p className="text-[14px] text-muted">Add an email address to invite them to the app.</p>}
                <form action={resetPin} className="mt-4 border-t border-line pt-4"><input type="hidden" name="id" value={String(e._id)} /><ConfirmSubmit variant="s" message={`Give ${e.name} a new kiosk PIN? Their old PIN stops working.`}><KeyRound size={14} aria-hidden />New kiosk PIN</ConfirmSubmit></form>
              </Card>
            ) : null}
          </div>
        </div>
      ) : t === "job" ? (
        <JobTab e={e} seePay={seePay} />
      ) : t === "leave" ? (
        <LeaveTab cid={cid} id={e._id} />
      ) : t === "reviews" ? (
        <ReviewsTab cid={cid} id={e._id} />
      ) : t === "training" ? (
        <TrainingTab cid={cid} id={e._id} certs={certs} />
      ) : t === "projects" ? (
        <Card title="Projects" pad={false}>
          <Table cols={[{ label: "Project" }, { label: "Role" }, { label: "Time", num: true }, { label: "Status" }]} rows={projects.map((p) => { const m = p.members.find((x) => String(x.employeeId) === String(e._id)); const [s, tone] = statusOf(p.status); return { key: String(p._id), href: `/projects/${p._id}`, cells: [<b key="n">{p.name}</b>, m?.role ?? "", `${m?.percent ?? 0}%`, <Badge key="s" tone={tone}>{s}</Badge>], phone: { title: p.name, sub: `${m?.role ?? ""} · ${m?.percent ?? 0}%`, right: <Badge tone={tone}>{s}</Badge> } }; })} empty="Not on any projects." />
        </Card>
      ) : t === "documents" ? (
        <Card title="Documents" pad={false}>
          <Table cols={[{ label: "Document" }, { label: "Type" }, { label: "Added" }]} rows={(e.documents ?? []).map((d, i) => ({ key: String(i), cells: [<b key="n">{d.name}</b>, d.kind ?? "", dshort(d.uploadedAt)], phone: { title: d.name, sub: `${d.kind} · ${dshort(d.uploadedAt)}` } }))} empty="No documents yet." />
        </Card>
      ) : (
        <HistoryTab cid={cid} e={e} />
      )}
    </>
  );
}

async function JobTab({ e, seePay }: { e: { _id: Types.ObjectId; monthlyGross?: number | null; staffType?: string | null }; seePay: boolean }) {
  const slips = seePay ? await Payslip.find({ employeeId: e._id }).sort({ period: -1 }).limit(12).lean() : [];
  return (
    <Card title="Pay history" pad={false}>
      {seePay ? (
        <Table cols={[{ label: "Month" }, { label: "Gross", num: true }, { label: "Tax", num: true }, { label: "Net", num: true }, { label: "" }]} rows={slips.map((s) => ({ key: String(s._id), href: `/payroll/payslips/${s._id}`, cells: [<b key="m">{period(s.period)}</b>, naira(s.gross), naira(s.paye), naira(s.net), null], phone: { title: period(s.period), sub: `Gross ${naira(s.gross)}`, right: <b>{naira(s.net)}</b> } }))} empty="No payslips yet." />
      ) : <p className="p-5 text-[14px] text-muted">Only HR and the owner can see pay.</p>}
    </Card>
  );
}

async function LeaveTab({ cid, id }: { cid: Types.ObjectId; id: Types.ObjectId }) {
  const list = await LeaveRequest.find({ companyId: cid, employeeId: id }).sort({ start: -1 }).limit(40).lean();
  return (
    <Card title="Leave history" pad={false}>
      <Table cols={[{ label: "Leave" }, { label: "Days", num: true }, { label: "Status" }, { label: "Decided by" }]} rows={list.map((l) => { const [s, tone] = statusOf(l.status); return { key: String(l._id), cells: [<b key="t">{cap(l.type)} · {range(l.start, l.end)} {new Date(l.start).getFullYear()}</b>, l.days, <Badge key="s" tone={tone}>{s}</Badge>, l.decidedBy ?? "—"], phone: { title: `${cap(l.type)} · ${range(l.start, l.end)}`, sub: `${l.days} days`, right: <Badge tone={tone}>{s}</Badge> } }; })} empty="No leave taken yet." />
    </Card>
  );
}

async function ReviewsTab({ cid, id }: { cid: Types.ObjectId; id: Types.ObjectId }) {
  const [reviews, goals] = await Promise.all([Review.find({ companyId: cid, employeeId: id }).sort({ createdAt: -1 }).lean(), Goal.find({ companyId: cid, employeeId: id }).lean()]);
  const cycles = new Map((await ReviewCycle.find({ _id: { $in: reviews.map((r) => r.cycleId) } }).lean()).map((c) => [String(c._id), c.name]));
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card title="Reviews" pad={false}>
        <Table cols={[{ label: "Review" }, { label: "By" }, { label: "Score", num: true }, { label: "Status" }]} rows={reviews.map((r) => { const [s, tone] = statusOf(r.status); return { key: String(r._id), href: `/performance/reviews/${r._id}`, cells: [<b key="c">{cycles.get(String(r.cycleId)) ?? "Review"} · {r.kind}</b>, r.reviewer ?? "—", r.overall?.toFixed(1) ?? "—", <Badge key="s" tone={tone}>{s}</Badge>], phone: { title: `${cycles.get(String(r.cycleId)) ?? "Review"} · ${r.kind}`, right: <Badge tone={tone}>{s}</Badge> } }; })} empty="No reviews yet." />
      </Card>
      <Card title="Goals">{goals.length ? <ul className="flex flex-col gap-3.5">{goals.map((g) => <li key={String(g._id)}><div className="mb-1 flex justify-between gap-3 text-[13.5px]"><span>{g.title}</span><b>{g.progress}%</b></div><Bar value={g.progress} label={g.title} /></li>)}</ul> : <p className="text-[14px] text-muted">No goals yet.</p>}</Card>
    </div>
  );
}

async function TrainingTab({ cid, id, certs }: { cid: Types.ObjectId; id: Types.ObjectId; certs: Array<{ _id: unknown; title: string; number: string; issuedAt?: Date | null; revoked?: boolean | null }> }) {
  const courses = await Course.find({ companyId: cid, "enrolled.employeeId": id }).lean();
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Card title="Courses" pad={false}>
        <Table cols={[{ label: "Course" }, { label: "Status" }]} rows={courses.map((c) => { const m = c.enrolled.find((x) => String(x.employeeId) === String(id)); const [s, tone] = statusOf(m?.status === "in_progress" ? "on_track" : m?.status ?? "not_started"); return { key: String(c._id), href: `/training/${c._id}`, cells: [<b key="t">{c.title}</b>, <Badge key="s" tone={tone}>{m?.status === "in_progress" ? "In progress" : s}</Badge>], phone: { title: c.title, right: <Badge tone={tone}>{s}</Badge> } }; })} empty="No courses yet." />
      </Card>
      <Card title="Certificates" pad={false}>
        <Table cols={[{ label: "Certificate" }, { label: "Number" }, { label: "Issued" }]} rows={certs.map((c) => ({ key: String(c._id), href: `/certificates/${c._id}`, cells: [<b key="t">{c.title}</b>, <code key="n" className="text-[12.5px]">{c.number}</code>, c.revoked ? <Badge key="r" tone="coral">Revoked</Badge> : dshort(c.issuedAt)], phone: { title: c.title, sub: c.number } }))} empty="No certificates yet." />
      </Card>
    </div>
  );
}

async function HistoryTab({ cid, e }: { cid: Types.ObjectId; e: { _id: Types.ObjectId; name: string } }) {
  const [log, lists] = await Promise.all([AuditLog.find({ companyId: cid, $or: [{ target: e.name }, { target: String(e._id) }, { target: new RegExp(e.name) }] }).sort({ createdAt: -1 }).limit(40).lean(), Checklist.find({ companyId: cid, employeeId: e._id }).lean()]);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card title="Changes to this record">
        {log.length ? <ol className="list">{log.map((l) => <li key={String(l._id)} className="flex-col items-start! gap-0.5"><b className="text-[14px]">{l.action}</b><span className="text-[12.5px] text-muted">{l.actor} · {dlong(l.createdAt as Date)}</span></li>)}</ol> : <p className="text-[14px] text-muted">No changes recorded yet.</p>}
      </Card>
      <Card title="Checklists">
        {lists.length ? <ul className="flex flex-col gap-4">{lists.map((c) => { const d = c.items.filter((i) => i.done).length; return <li key={String(c._id)}><div className="mb-1 flex justify-between text-[13.5px]"><Link href="/onboarding">{c.name}</Link><span className="text-muted">{d} of {c.items.length}</span></div><Bar value={c.items.length ? (d / c.items.length) * 100 : 0} label={c.name ?? ""} /></li>; })}</ul> : <p className="text-[14px] text-muted">No checklists.</p>}
      </Card>
    </div>
  );
}
