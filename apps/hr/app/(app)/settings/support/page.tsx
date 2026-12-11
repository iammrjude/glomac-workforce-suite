import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { SupportTicket } from "@workforce/db";
import { Avatar, Badge, Card, Empty, Note, PageHead, cn } from "@/components/ui";
import { Submit } from "@/components/client";
import { getCtx } from "@/lib/session";
import { openTicket, replyTicket } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Glomac support" };

const CATS: Array<[string, string]> = [["howto", "How do I…"], ["billing", "Billing and payment"], ["payroll", "Payroll"], ["feature", "Feature request"], ["other", "Something else"]];
const STATUS: Record<string, [string, string]> = { open: ["Waiting for Glomac", "gold"], waiting: ["Glomac replied", "teal"], closed: ["Closed", "gray"] };
const fmt = (d?: Date | null) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }) : "");

/** Contact the Glomac team that runs Workforce Suite, and read their replies. */
export default async function SupportPage({ searchParams }: PageProps<"/settings/support">) {
  const ctx = await getCtx();
  if (ctx.role !== "owner" && ctx.role !== "hr") {
    return (
      <>
        <PageHead title="Glomac support" crumbs={[{ label: "Settings" }]} />
        <Card><p className="text-sm">Your HR team contacts Glomac on the company’s behalf. Tell them what went wrong, including any error code you saw.</p></Card>
      </>
    );
  }
  const q = await searchParams;
  const tickets = await SupportTicket.find({ companyId: ctx.company._id }).sort({ updatedAt: -1 }).limit(50).lean();
  const sel = tickets.find((t) => String(t._id) === q.t);
  return (
    <>
      <PageHead title="Glomac support" sub="Questions about Workforce Suite, billing or a problem you hit. Glomac usually replies within a few hours on working days." crumbs={[{ label: "Settings" }]} />
      {ctx.company.security?.allowGlomacSupport ? null : <Note tone="navy">Glomac staff can’t see your employee data. If they need to look, turn on support access in <Link href="/settings/security">Security and sign-in</Link>.</Note>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col gap-5">
          <Card title="New message">
            <form action={openTicket} className="grid gap-4">
              <div className="field"><label htmlFor="subject">Subject</label><input id="subject" name="subject" required maxLength={120} className="inp" /></div>
              <div className="field"><label htmlFor="category">About</label><select id="category" name="category" className="inp">{CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              <div className="field"><label htmlFor="nb">Message</label><textarea id="nb" name="body" rows={5} required maxLength={5000} className="inp" placeholder="What happened? Include any error code you saw." /></div>
              <div className="flex justify-end"><Submit pending="Sending…">Send to Glomac</Submit></div>
            </form>
          </Card>
          <Card title="Your conversations" pad={false}>
            {tickets.length ? (
              <ul>
                {tickets.map((t) => {
                  const [label, tone] = STATUS[t.status ?? "open"] ?? STATUS.open!;
                  return (
                    <li key={String(t._id)} className="border-t border-[#eef0f3] first:border-t-0">
                      <Link href={`/settings/support?t=${t._id}`} className={cn("flex items-center justify-between gap-3 px-5 py-3.5 text-inherit no-underline hover:bg-surface", sel && String(sel._id) === String(t._id) && "bg-teal-50")}>
                        <span className="min-w-0"><b className="block truncate font-semibold">{t.subject}</b><span className="text-[12.5px] text-muted">{fmt(t.updatedAt as Date)}</span></span>
                        <Badge tone={tone}>{label}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <div className="p-5"><Empty icon={LifeBuoy} title="No messages yet" text="Anything you send to Glomac shows here with their replies." /></div>}
          </Card>
        </div>
        {sel ? (
          <Card title={sel.subject}>
            <ol className="flex flex-col gap-4">
              {sel.messages.filter((m) => !m.internal).map((m, i) => (
                <li key={i} className={cn("flex items-start gap-3", m.glomac && "flex-row-reverse")}>
                  <Avatar name={m.glomac ? "Glomac Support" : m.from ?? "You"} size={34} />
                  <div className={cn("min-w-0 max-w-[32rem] rounded-2xl px-4 py-3", m.glomac ? "bg-teal-50" : "bg-surface")}>
                    <div className="flex items-baseline justify-between gap-4"><b className="text-[14px] font-semibold">{m.glomac ? "Glomac Support" : m.from}</b><span className="shrink-0 text-[12px] text-muted">{fmt(m.at)}</span></div>
                    <p className="mt-1.5 text-[14px] leading-relaxed whitespace-pre-line">{m.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <form action={replyTicket} className="mt-5 grid gap-3">
              <input type="hidden" name="id" value={String(sel._id)} />
              <div className="field"><label htmlFor="rb">{sel.status === "closed" ? "Write again to reopen this conversation" : "Reply"}</label><textarea id="rb" name="body" rows={3} maxLength={5000} className="inp" /></div>
              <div className="flex justify-end"><Submit pending="Sending…">Send</Submit></div>
            </form>
          </Card>
        ) : tickets.length ? <Card><p className="text-sm text-muted">Choose a conversation to read Glomac’s replies.</p></Card> : null}
      </div>
    </>
  );
}
