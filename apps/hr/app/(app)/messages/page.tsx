import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquare, Plus, Users } from "lucide-react";
import { Message } from "@workforce/db";
import { Empty, LinkBtn, Note, PageHead } from "@/components/ui";
import { sp } from "@/lib/data";
import { getCtx } from "@/lib/session";
import { chats } from "./data";
import { ChatList } from "./list";

export const instant = false;
export const metadata: Metadata = { title: "Messages" };

/** C1: messages. Phones see the list; laptops see the list and an empty chat pane. */
export default async function MessagesPage({ searchParams }: PageProps<"/messages">) {
  const ctx = await getCtx();
  const q = await searchParams;
  if (!ctx.employee) return <><PageHead title="Messages" /><Empty icon={MessageSquare} title="Messages need a staff record" text="Ask HR to link your account to your staff record." /></>;
  const list = await chats(ctx.company._id, ctx.employee._id);
  const reported = ["owner", "hr"].includes(ctx.role) ? await Message.countDocuments({ companyId: ctx.company._id, reported: true }) : 0;
  return (
    <>
      <PageHead title="Messages" sub={`Message anyone at ${ctx.company.name}: staff, contractors, interns, NYSC members and casual workers`} actions={<><LinkBtn href="/messages/new?group=1" icon={Users}>New group</LinkBtn><LinkBtn variant="p" href="/messages/new" icon={Plus}>New message</LinkBtn></>} />
      {reported ? <Note tone="coral">{reported} message{reported === 1 ? " was" : "s were"} reported to HR. <Link href="/messages/reported" className="font-semibold">Review</Link></Note> : null}
      <div className="card grid overflow-hidden p-0! lg:h-[calc(100dvh-230px)] lg:min-h-120 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="min-h-0 lg:border-r lg:border-line"><ChatList list={list} q={sp(q.q)} filter={sp(q.f)} /></div>
        <div className="hidden place-items-center p-8 lg:grid"><Empty icon={MessageSquare} title="Choose a chat" text="Messages are private to the people in the chat. HR only sees a message if someone reports it." /></div>
      </div>
    </>
  );
}
