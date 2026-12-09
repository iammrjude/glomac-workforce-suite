import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Flag, Plus, Send, Users } from "lucide-react";
import { Conversation, Employee, Message } from "@workforce/db";
import { Avatar, Badge, cn, LinkBtn, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { idOrNull, sp, STAFF_TONE, staffLabel } from "@/lib/data";
import { getCtx } from "@/lib/session";
import { tshort } from "@/lib/time";
import { leaveGroup, report, send } from "../actions";
import { chats } from "../data";
import { ChatList } from "../list";

export const instant = false;
export const metadata: Metadata = { title: "Messages" };

const day = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" });

/** C1: one chat. */
export default async function ChatPage({ params, searchParams }: PageProps<"/messages/[id]">) {
  const ctx = await getCtx();
  const { id } = await params;
  const q = await searchParams;
  const eid = ctx.employee?._id;
  const cid = idOrNull(id);
  const c = eid && cid ? await Conversation.findOne({ _id: cid, companyId: ctx.company._id, participants: eid }).lean() : null;
  if (!c || !eid) notFound();
  await Message.updateMany({ conversationId: c._id, readBy: { $ne: eid } }, { $addToSet: { readBy: eid } });
  const [list, msgs, people] = await Promise.all([
    chats(ctx.company._id, eid),
    Message.find({ conversationId: c._id }).sort({ createdAt: -1 }).limit(200).lean(),
    Employee.find({ _id: { $in: c.participants } }).select("name jobTitle staffType department mentorId school").lean(),
  ]);
  const others = people.filter((p) => String(p._id) !== String(eid));
  const name = new Map(people.map((p) => [String(p._id), p.name]));
  const group = !!c.name || others.length > 1;
  const title = c.name || others.map((o) => o.name).join(", ");
  const one = !group ? others[0] : undefined;
  const mentor = one?.mentorId ? await Employee.findById(one.mentorId).select("name").lean() : null;
  const ordered = [...msgs].reverse();
  return (
    <>
      <div className="max-lg:hidden"><PageHead title="Messages" actions={<><LinkBtn href="/messages/new?group=1" icon={Users}>New group</LinkBtn><LinkBtn variant="p" href="/messages/new" icon={Plus}>New message</LinkBtn></>} /></div>
      <div className="card grid overflow-hidden p-0! max-lg:-mx-1 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_260px]">
        <div className="hidden min-h-0 border-r border-line lg:block lg:h-[calc(100dvh-230px)] lg:min-h-120"><ChatList list={list} current={id} q={sp(q.q)} filter={sp(q.f)} /></div>
        <section aria-label={`Chat with ${title}`} className="flex h-[calc(100dvh-150px)] min-h-105 min-w-0 flex-col lg:h-[calc(100dvh-230px)] lg:min-h-120">
          <header className="flex items-center gap-3 border-b border-line px-3 py-2.5 sm:px-4">
            <Link href="/messages" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface lg:hidden" aria-label="Back to messages"><ArrowLeft size={18} aria-hidden /></Link>
            {group ? <span className="grid size-9 place-items-center rounded-full bg-navy-50 text-navy-700"><Users size={17} aria-hidden /></span> : <Avatar name={title} size={36} />}
            <span className="min-w-0 flex-1"><b className="block truncate text-[14.5px]">{title}</b><span className="block truncate text-[12.5px] text-muted">{group ? `${people.length} people` : [one?.jobTitle, one?.department].filter(Boolean).join(" · ")}</span></span>
            {group ? <form action={leaveGroup}><input type="hidden" name="id" value={id} /><Submit small variant="s">Leave group</Submit></form> : null}
          </header>
          <ol className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto bg-surface/60 px-3 py-4 sm:px-5">
            {ordered.length ? null : <li className="m-auto text-[14px] text-muted">No messages yet. Say hello.</li>}
            {ordered.map((m, i) => {
              const mine = String(m.senderId) === String(eid);
              const at = new Date(m.createdAt as Date);
              const prev = ordered[i - 1];
              const newDay = !prev || day(new Date(prev.createdAt as Date)) !== day(at);
              return (
                <li key={String(m._id)} className="flex flex-col">
                  {newDay ? <span className="my-2 self-center rounded-full bg-white px-3 py-0.5 text-[12px] text-muted">{day(at)}</span> : null}
                  <div className={cn("group flex max-w-[85%] items-end gap-1.5 sm:max-w-[70%]", mine ? "flex-row-reverse self-end" : "self-start")}>
                    <div className={cn("rounded-[14px] px-3.5 py-2 text-[14px] leading-relaxed whitespace-pre-wrap wrap-break-word", mine ? "rounded-br-sm bg-teal text-white" : "rounded-bl-sm border border-line bg-white text-ink")}>
                      {group && !mine ? <b className="block text-[12px] text-teal">{name.get(String(m.senderId)) ?? "Former staff"}</b> : null}
                      {m.body}
                      <span className={cn("mt-0.5 block text-right text-[11px]", mine ? "text-white/75" : "text-muted")}>{tshort(at)}{m.reported ? " · reported" : ""}</span>
                    </div>
                    {!mine && !m.reported ? <form action={report}><input type="hidden" name="mid" value={String(m._id)} /><button className="grid size-7 place-items-center rounded-md text-[#9aa3b2] opacity-60 hover:bg-white hover:text-coral focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100" aria-label="Report this message to HR" title="Report to HR"><Flag size={14} aria-hidden /></button></form> : null}
                  </div>
                </li>
              );
            })}
            <li id="end" aria-hidden />
          </ol>
          <form action={send} className="flex items-end gap-2 border-t border-line p-2.5 sm:p-3">
            <input type="hidden" name="id" value={id} />
            <label htmlFor="body" className="sr-only">Message</label>
            <textarea id="body" name="body" rows={1} required maxLength={4000} placeholder="Write a message" className="inp min-h-11 flex-1 resize-none py-2.5!" />
            <Submit icon={<Send size={16} aria-hidden />} pending="Sending…">Send</Submit>
          </form>
        </section>
        <aside className="hidden border-l border-line p-5 xl:block">
          {one ? (
            <div className="flex flex-col items-center gap-2 text-center">
              <Avatar name={one.name} size={64} />
              <b className="font-display text-[16px]">{one.name}</b>
              <span className="text-[13px] text-muted">{one.jobTitle}</span>
              <Badge tone={STAFF_TONE[one.staffType ?? "full_time"]}>{staffLabel(one.staffType)}</Badge>
              <dl className="kv mt-3 w-full text-left">{one.department ? <div><dt>Department</dt><dd>{one.department}</dd></div> : null}{mentor ? <div><dt>Mentor</dt><dd>{mentor.name}</dd></div> : null}{one.school ? <div><dt>School</dt><dd>{one.school}</dd></div> : null}</dl>
            </div>
          ) : (
            <><b className="font-display text-[15px]">People</b><ul className="mt-3 flex flex-col gap-2 text-[13.5px]">{people.map((p) => <li key={String(p._id)} className="flex items-center gap-2"><Avatar name={p.name} size={28} />{p.name}{String(p._id) === String(eid) ? " (you)" : ""}</li>)}</ul></>
          )}
          <p className="mt-6 text-[12px] text-muted">Messages are private to the people in the chat. HR only sees a message if someone reports it.</p>
        </aside>
      </div>
    </>
  );
}
