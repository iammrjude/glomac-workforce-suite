import type { Metadata } from "next";
import Link from "next/link";
import { Filter, Inbox, Send } from "lucide-react";
import { Company, Employee, Invoice, Plan, SupportTicket } from "@workforce/db";
import { Avatar, Badge, Empty, LinkBtn, PageHead, cn } from "@/components/ui";
import { Submit } from "@/components/client";
import { DAY, daysLate, idOrNull, isOverdue, monthlyFee, naira, nowMs, sp, total } from "@/lib/data";
import { dshort } from "@/lib/time";
import { requireArea } from "@/lib/session";
import { answerTicket, pauseLock, reopenTicket, saveDraft } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Support inbox" };

const CAT: Record<string, [string, string]> = { billing: ["Billing", "coral"], feature: ["Feature request", "navy"], payroll: ["Payroll", "gold"], howto: ["How to", "gray"], other: ["Other", "gray"] };
const FILTERS: Array<[string, string]> = [["", "Open and waiting"], ["open", "Open"], ["waiting", "Waiting for the client"], ["closed", "Closed"], ["all", "All tickets"]];

/** "20 min", "2 h", "Yesterday", "2 days", "3 Dec". */
function age(d: Date | null | undefined, now: number) {
  if (!d) return "";
  const s = (now - new Date(d).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  if (s < 2 * 86400) return "Yesterday";
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} days`;
  return dshort(d);
}
const msgAge = (d: Date | null | undefined, now: number) => { const a = age(d, now); return / (min|h|days)$/.test(a) ? `${a} ago` : a; };
const span = (ms: number) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`; };

/** O9: support inbox. */
export default async function SupportPage({ searchParams }: PageProps<"/support">) {
  const ctx = await requireArea("support");
  const q = await searchParams;
  const f = FILTERS.some(([k]) => k === sp(q.f)) ? sp(q.f) : "";
  const now = nowMs();
  const match: Record<string, unknown> = f === "all" ? {} : f ? { status: f } : { status: { $in: ["open", "waiting"] } };
  const [tickets, open, replied] = await Promise.all([
    SupportTicket.find(match).sort({ createdAt: -1 }).limit(100).lean(),
    SupportTicket.countDocuments({ status: "open" }),
    SupportTicket.find({ firstReplyAt: { $ne: null }, createdAt: { $gte: new Date(now - 90 * DAY) } }).select("createdAt firstReplyAt").lean(),
  ]);
  const avg = replied.length ? replied.reduce((s, t) => s + (new Date(t.firstReplyAt!).getTime() - new Date(t.createdAt).getTime()), 0) / replied.length : 0;
  const companies = new Map((await Company.find({ _id: { $in: tickets.map((t) => t.companyId) } }).select("name").lean()).map((c) => [String(c._id), c.name]));
  const sel = tickets.find((t) => String(t._id) === sp(q.t)) ?? (sp(q.t) ? await SupportTicket.findById(idOrNull(sp(q.t))).lean() : null) ?? tickets[0];
  const link = (id: string) => `/support?${new URLSearchParams({ ...(f ? { f } : {}), t: id })}`;

  let panel = null;
  if (sel) {
    const [c, unpaid] = await Promise.all([Company.findById(sel.companyId).lean(), Invoice.find({ companyId: sel.companyId, status: { $ne: "paid" }, void: { $ne: true } }).lean()]);
    if (c) {
      const plan = await Plan.findOne({ key: c.planKey }).lean();
      const people = await Employee.countDocuments({ companyId: c._id, status: { $ne: "exited" } });
      const late = unpaid.filter((i) => isOverdue(i, now));
      const fee = monthlyFee(c, plan);
      panel = { c, plan, people, fee, owed: late.reduce((s, i) => s + total(i), 0), days: late.reduce((m, i) => Math.max(m, daysLate(i, now)), 0) };
    }
  }
  const cname = sel ? companies.get(String(sel.companyId)) ?? panel?.c.name ?? "" : "";
  const visible = sel ? sel.messages.filter(Boolean) : [];

  return (
    <>
      <PageHead title="Support inbox" sub={`${open} open${avg ? ` · average first reply ${span(avg)}` : ""}`}
        actions={
          <details className="relative">
            <summary className="btn bs list-none [&::-webkit-details-marker]:hidden"><Filter size={15} aria-hidden />Filter{f ? ` · ${FILTERS.find(([k]) => k === f)![1]}` : ""}</summary>
            <ul className="absolute right-0 z-20 mt-2 w-60 rounded-xl border border-line bg-white p-1.5 shadow-lg">
              {FILTERS.map(([k, label]) => <li key={k}><Link href={k ? `/support?f=${k}` : "/support"} className={cn("block rounded-lg px-3 py-2 text-sm text-ink no-underline hover:bg-surface", k === f && "bg-teal-50 font-semibold text-teal")}>{label}</Link></li>)}
            </ul>
          </details>
        } />
      {!tickets.length && !sel ? (
        <Empty icon={Inbox} title="No tickets here" text={f ? "Nothing matches this filter." : "When clients contact Glomac from their HR app, their messages land here."} action={f ? <LinkBtn href="/support">Show open tickets</LinkBtn> : null} />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)_260px]">
          <nav aria-label="Tickets" className="flex flex-col gap-2.5">
            {tickets.map((t) => {
              const on = sel && String(t._id) === String(sel._id);
              const [cat, tone] = CAT[t.category ?? "other"] ?? CAT.other!;
              return (
                <Link key={String(t._id)} href={link(String(t._id))} scroll={false} aria-current={on ? "true" : undefined}
                  className={cn("block rounded-[14px] border bg-white px-4 py-3.5 text-inherit no-underline transition-colors hover:border-teal", on ? "border-2 border-teal bg-teal-50" : "border-line")}>
                  <span className="flex items-baseline justify-between gap-3"><b className="text-[14px] font-semibold text-ink">{companies.get(String(t.companyId)) ?? "Unknown company"}</b><span className="shrink-0 text-[12.5px] text-muted">{age(t.createdAt, now)}</span></span>
                  <span className="mt-1.5 block text-[14px] text-ink">{t.subject}</span>
                  <span className="mt-2 flex flex-wrap gap-1.5"><Badge tone={tone}>{cat}</Badge>{t.status === "waiting" ? <Badge tone="sky">Waiting for client</Badge> : t.status === "closed" ? <Badge tone="gray">Closed</Badge> : null}</span>
                </Link>
              );
            })}
            {!tickets.length ? <p className="card text-sm text-muted">No tickets match this filter.</p> : null}
          </nav>

          {sel ? (
            <section className="card min-w-0" aria-labelledby="thread-title">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 id="thread-title">{sel.subject}</h2>
                <span className="flex gap-1.5">{sel.priority === "high" && sel.status !== "closed" ? <Badge tone="coral">Urgent</Badge> : null}{sel.status === "closed" ? <Badge tone="gray">Closed {dshort(sel.closedAt)}</Badge> : null}</span>
              </div>
              <ol className="flex flex-col gap-4">
                {visible.map((m, i) => (
                  <li key={i} className={cn("flex items-start gap-3", m.glomac && "flex-row-reverse")}>
                    <Avatar name={m.glomac ? "Glomac Support" : m.from ?? "Client"} size={36} />
                    <div className={cn("max-w-[34rem] min-w-0 rounded-2xl px-4 py-3", m.internal ? "border border-dashed border-gold bg-gold-50" : m.glomac ? "bg-teal-50" : "bg-surface")}>
                      <div className="flex items-baseline justify-between gap-4"><b className="text-[14px] font-semibold text-ink">{m.internal ? `${m.from} · internal note` : m.from}</b><span className="shrink-0 text-[12.5px] text-muted">{msgAge(m.at, now)}</span></div>
                      <div className="text-[12.5px] text-muted">{m.internal ? "Only Glomac staff see this" : m.glomac ? m.role || "Glomac" : `${cname} · ${m.role || sel.fromRole || "Client"}`}</div>
                      <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-line text-ink">{m.body}</p>
                    </div>
                  </li>
                ))}
                {sel.draft && sel.status !== "closed" ? (
                  <li className="flex flex-row-reverse items-start gap-3">
                    <Avatar name="Glomac Support" size={36} />
                    <div className="max-w-[34rem] min-w-0 rounded-2xl bg-teal-50 px-4 py-3">
                      <div className="flex items-baseline justify-between gap-4"><b className="text-[14px] font-semibold text-ink">Glomac Support</b><span className="text-[12.5px] text-muted">Draft</span></div>
                      <div className="text-[12.5px] text-muted">You</div>
                      <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-line text-ink">{sel.draft}</p>
                      <form action={saveDraft} className="mt-2"><input type="hidden" name="id" value={String(sel._id)} /><input type="hidden" name="f" value={f} /><input type="hidden" name="body" value="" /><button className="text-[13px] font-semibold text-teal underline-offset-2 hover:underline">Discard draft</button></form>
                    </div>
                  </li>
                ) : null}
              </ol>
              {sel.status === "closed" ? (
                <form action={reopenTicket} className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
                  <input type="hidden" name="id" value={String(sel._id)} /><input type="hidden" name="f" value={f} />
                  <p className="text-sm text-muted">This ticket is closed.</p><Submit variant="s" small>Reopen</Submit>
                </form>
              ) : (
                <form action={answerTicket} className="mt-5">
                  <input type="hidden" name="id" value={String(sel._id)} /><input type="hidden" name="f" value={f} />
                  <div className="field"><label htmlFor="body">Reply</label>
                    <textarea id="body" name="body" rows={3} placeholder="Write a reply" className="inp" maxLength={5000} />
                    {sel.draft ? <span className="hint">Leave this empty to send the draft above.</span> : null}
                  </div>
                  <div className="mt-3 flex flex-wrap justify-end gap-2.5">
                    <Submit variant="s" name="mode" value="note" pending="Adding…">Add internal note</Submit>
                    <Submit variant="s" name="mode" value="send" pending="Sending…">Send</Submit>
                    <Submit name="mode" value="close" pending="Sending…" icon={<Send size={15} aria-hidden />}>Send and close</Submit>
                  </div>
                </form>
              )}
            </section>
          ) : null}

          {panel ? (
            <aside className="card lg:col-start-2 xl:col-start-auto" aria-label="Company">
              <h2>{panel.c.name}</h2>
              <dl className="mt-4 flex flex-col gap-3.5 text-sm">
                <div><dt className="text-[13px] text-muted">Plan</dt><dd className="m-0 font-semibold">{panel.c.status === "trial" ? `${panel.plan?.name ?? ""} trial` : `${panel.plan?.name ?? panel.c.planKey} · ${panel.fee ? `${naira(panel.fee)} / month` : "Free"}`}</dd></div>
                <div><dt className="text-[13px] text-muted">Overdue</dt><dd className={cn("m-0 font-semibold", panel.owed > 0 && "text-coral")}>{panel.owed ? `${naira(panel.owed)} · ${panel.days} day${panel.days === 1 ? "" : "s"}` : "Nothing overdue"}</dd>
                {panel.owed > 0 || panel.c.status === "read_only" ? (
                  <dd className="m-0 mt-1">
                    {panel.c.lockPausedUntil && +new Date(panel.c.lockPausedUntil) > now ? <p className="text-[12.5px] text-muted">Lock paused until {dshort(panel.c.lockPausedUntil)}</p> : (
                      <form action={pauseLock}><input type="hidden" name="id" value={String(sel!._id)} /><input type="hidden" name="f" value={f} /><input type="hidden" name="companyId" value={String(panel.c._id)} />
                        <button className="text-[13px] font-semibold text-teal underline-offset-2 hover:underline">Pause the read-only lock for 7 days</button></form>
                    )}
                  </dd>
                ) : null}
                </div>
                <div><dt className="text-[13px] text-muted">People</dt><dd className="m-0 font-semibold">{panel.people.toLocaleString("en-NG")}</dd></div>
                <div><dt className="text-[13px] text-muted">Support access</dt><dd className="m-0 font-semibold">{panel.c.security?.allowGlomacSupport ? "Granted" : "Not granted"}</dd></div>
                {sel?.fromEmail ? <div><dt className="text-[13px] text-muted">Contact</dt><dd className="m-0 font-semibold break-all"><a href={`mailto:${sel.fromEmail}`}>{sel.fromEmail}</a></dd></div> : null}
              </dl>
              {ctx.can("companies") ? <LinkBtn href={`/companies/${panel.c._id}`} className="mt-5 w-full">Open company</LinkBtn> : null}
            </aside>
          ) : null}
        </div>
      )}
    </>
  );
}
