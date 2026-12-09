import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CheckCheck, X } from "lucide-react";
import { Notification } from "@workforce/db";
import { Card, cn, Empty, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { getCtx } from "@/lib/session";
import { ago } from "@/lib/time";
import { deleteNotification, markAllRead } from "../me/actions";

export const instant = false;
export const metadata: Metadata = { title: "Notifications" };

/** B10: everything the app has told me about. */
export default async function NotificationsPage() {
  const ctx = await getCtx();
  const list = ctx.employee ? await Notification.find({ companyId: ctx.company._id, employeeId: ctx.employee._id }).sort({ createdAt: -1 }).limit(60).lean() : [];
  const unread = list.filter((n) => !n.read).length;
  return (
    <>
      <PageHead title="Notifications" sub={unread ? `${unread} unread` : "All read"} actions={unread ? <form action={markAllRead}><Submit variant="s" icon={<CheckCheck size={16} aria-hidden />}>Mark all as read</Submit></form> : undefined} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        {list.length ? (
          <Card pad={false}>
            <ul>
              {list.map((n) => (
                <li key={String(n._id)} className={cn("flex items-start gap-3 border-t border-[#eef0f3] px-5 py-4 first:border-t-0", !n.read && "bg-teal-50/50")}>
                  <span className={cn("mt-1.5 size-2.5 flex-none rounded-full", n.read ? "bg-transparent" : "bg-teal")} aria-label={n.read ? undefined : "Unread"} />
                  <div className="min-w-0 flex-1">
                    {n.link ? <Link href={n.link} className="text-[14px] font-semibold text-ink no-underline hover:text-teal">{n.text}</Link> : <span className="text-[14px] font-semibold">{n.text}</span>}
                    <div className="text-[12.5px] text-muted">{ago(n.createdAt as Date)}</div>
                  </div>
                  <form action={deleteNotification}><input type="hidden" name="id" value={String(n._id)} /><button type="submit" aria-label="Remove" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface"><X size={15} aria-hidden /></button></form>
                </li>
              ))}
            </ul>
          </Card>
        ) : <Empty icon={Bell} title="No notifications" text="We’ll let you know when something needs you." />}
        <Card title="How we reach you">
          <ul className="list text-[14px]">
            <li className="justify-between"><span>In the app</span><span className="text-muted">Always on</span></li>
            <li className="justify-between"><span>Email</span><span className="text-muted">When email is connected</span></li>
            <li className="justify-between"><span>WhatsApp</span><span className="text-muted">Coming soon</span></li>
            <li className="justify-between"><span>SMS (payslips only)</span><span className="text-muted">Coming soon</span></li>
          </ul>
        </Card>
      </div>
    </>
  );
}
