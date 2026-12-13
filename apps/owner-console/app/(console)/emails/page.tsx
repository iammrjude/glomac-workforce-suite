// apps/owner-console/app/(console)/emails/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { EmailJob, type EMAIL_STATUS } from "@workforce/db";
import { dailyLimit, emailEnabled, fromAddress } from "@workforce/email";
import { Badge, Card, Chips, Note, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireArea } from "@/lib/session";
import { nowMs, sp } from "@/lib/data";
import { dmed, when } from "@/lib/time";
import { retry, sendNow } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Emails" };

const FILTERS: Array<[string, string, Array<(typeof EMAIL_STATUS)[number]>]> = [
  ["", "All", []], ["waiting", "Waiting", ["pending", "sending"]], ["sent", "Sent", ["sent"]], ["failed", "Failed", ["failed"]], ["logged", "Logged only", ["logged"]],
];
const TONE: Record<string, string> = { pending: "gold", sending: "gold", sent: "teal", failed: "coral", logged: "gray" };
const LABEL: Record<string, string> = { pending: "Waiting", sending: "Sending", sent: "Sent", failed: "Failed", logged: "Logged only" };
const PER = 50;

/** Every email the suite has sent or will send, newest first, so the team can check delivery and retry failures. */
export default async function EmailsPage({ searchParams }: PageProps<"/emails">) {
  await requireArea("settings");
  const q = await searchParams;
  const f = FILTERS.find(([k]) => k === sp(q.s)) ?? FILTERS[0]!;
  const page = Math.max(1, Math.floor(Number(sp(q.page)) || 1));
  const filter = f[2].length ? { status: { $in: f[2] } } : {};
  const dayAgo = new Date(nowMs() - 864e5);
  const [jobs, count, waiting, failed, sentToday] = await Promise.all([
    EmailJob.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PER).limit(PER).select("to kind subject status attempts lastError createdAt sentAt sendAfter").lean(),
    EmailJob.countDocuments(filter),
    EmailJob.countDocuments({ status: { $in: ["pending", "sending"] } }),
    EmailJob.countDocuments({ status: "failed" }),
    EmailJob.countDocuments({ status: "sent", sentAt: { $gt: dayAgo } }),
  ]);
  const limit = dailyLimit();
  const href = (p: number) => `/emails?${new URLSearchParams({ ...(f[0] ? { s: f[0] } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;
  return (
    <>
      <PageHead title="Emails" sub="Invitations, payslips, invoices and reminders the suite has sent" actions={<form action={sendNow}><Submit variant="s" pending="Sending…">Send waiting emails now</Submit></form>} />
      {emailEnabled()
        ? <Note tone="teal">Sending from {fromAddress().address}. {sentToday} sent in the last 24 hours{limit ? ` (daily limit ${limit})` : ""}. Waiting emails go out every 15 minutes.</Note>
        : <Note tone="gold">Email sending isn’t set up: there are no SMTP settings, so emails are only written to the server log. See SETUP-EMAIL.md.</Note>}
      <Chips label="Show" items={FILTERS.map(([k, label]) => ({ label, href: k ? `/emails?s=${k}` : "/emails", on: k === f[0], n: k === "waiting" ? waiting : k === "failed" ? failed : undefined }))} />
      <Card pad={false}>
        {jobs.length ? (
          <div className="tw rounded-none! border-0!">
            <table className="t">
              <caption className="sr-only">Emails</caption>
              <thead><tr><th scope="col">To</th><th scope="col">Email</th><th scope="col">Status</th><th scope="col">When</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={String(j._id)}>
                    <td className="max-w-56 truncate">{j.to}</td>
                    <td className="min-w-56"><span className="block">{j.subject || j.kind}</span><span className="text-[12px] text-muted">{j.kind}{j.attempts ? ` · ${j.attempts} ${j.attempts === 1 ? "try" : "tries"}` : ""}</span>{j.lastError ? <span className="block text-[12px] text-[#a23f22]">{j.lastError.slice(0, 160)}</span> : null}</td>
                    <td><Badge tone={TONE[j.status ?? ""] ?? "gray"}>{LABEL[j.status ?? ""] ?? j.status}</Badge></td>
                    <td className="whitespace-nowrap text-[13px]" title={dmed(j.createdAt)}>{when(j.sentAt ?? j.createdAt)}{j.status === "pending" && j.sendAfter && new Date(j.sendAfter).getTime() > nowMs() ? <span className="block text-[12px] text-muted">next try {when(j.sendAfter)}</span> : null}</td>
                    <td>{j.status === "failed" ? <form action={retry}><input type="hidden" name="id" value={String(j._id)} /><Submit small variant="s" pending="Trying…">Try again</Submit></form> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="p-6 text-center text-muted">No emails here.</p>}
      </Card>
      {count > PER ? (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted">Showing {(page - 1) * PER + 1}–{Math.min(count, page * PER)} of {count}</span>
          <span className="flex gap-2">{page > 1 ? <Link className="btn bs" href={href(page - 1)}>Newer</Link> : null}{page * PER < count ? <Link className="btn bs" href={href(page + 1)}>Older</Link> : null}</span>
        </nav>
      ) : null}
    </>
  );
}
