import Link from "next/link";
import { Search, Users } from "lucide-react";
import { Avatar, cn } from "@/components/ui";
import { tshort } from "@/lib/time";
import type { Chat } from "./data";

const when = (d: Date) => {
  const day = (x: Date) => x.toLocaleDateString("en-GB", { timeZone: "Africa/Lagos" });
  const now = new Date();
  if (day(d) === day(now)) return tshort(d);
  if (day(d) === day(new Date(now.getTime() - 864e5))) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });
};

/** The chat list (left column on laptops, the whole screen on phones). */
export function ChatList({ list, current, q, filter }: { list: Chat[]; current?: string; q: string; filter: string }) {
  const shown = list.filter((c) => (filter === "unread" ? c.unread > 0 : filter === "groups" ? c.group : true)).filter((c) => !q || `${c.title} ${c.last?.body ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const unread = list.filter((c) => c.unread).length;
  const base = current ? `/messages/${current}` : "/messages";
  return (
    <div className="flex min-h-0 flex-col">
      <form className="relative p-3" role="search" action={base}>
        <label htmlFor="mq" className="sr-only">Search messages</label>
        <Search size={16} className="absolute top-1/2 left-6 -translate-y-1/2 text-muted" aria-hidden />
        <input id="mq" name="q" defaultValue={q} placeholder="Search messages" className="inp pl-9!" />
        {filter ? <input type="hidden" name="f" value={filter} /> : null}
      </form>
      <div className="flex gap-1.5 px-3 pb-2">
        {([["", "All"], ["unread", `Unread${unread ? ` ${unread}` : ""}`], ["groups", "Groups"]] as const).map(([k, l]) => <Link key={k} href={`${base}${k ? `?f=${k}` : ""}`} aria-current={filter === k ? "page" : undefined} className={cn("rounded-full px-3 py-1 text-[13px] font-semibold no-underline", filter === k ? "bg-navy text-white" : "bg-surface text-[#3a4456]")}>{l}</Link>)}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {shown.length ? shown.map((c) => (
          <li key={c.id}>
            <Link href={`/messages/${c.id}`} aria-current={c.id === current ? "page" : undefined} className={cn("flex items-center gap-3 border-l-[3px] px-3 py-3 text-inherit no-underline hover:bg-surface", c.id === current ? "border-teal bg-teal-50" : "border-transparent")}>
              {c.group ? <span className="grid size-10 shrink-0 place-items-center rounded-full bg-navy-50 text-navy-700"><Users size={18} aria-hidden /></span> : <Avatar name={c.title} size={40} />}
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2"><b className="truncate text-[14px]">{c.title}</b>{c.last ? <span className="shrink-0 text-[12px] text-muted">{when(new Date(c.last.at))}</span> : null}</span>
                <span className="flex items-center justify-between gap-2"><span className={cn("truncate text-[13px]", c.unread ? "font-semibold text-ink" : "text-muted")}>{c.last ? `${c.last.mine ? "You: " : c.group ? `${c.last.from}: ` : ""}${c.last.body}` : "No messages yet"}</span>{c.unread ? <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-teal px-1.5 text-[11px] font-bold text-white">{c.unread}</span> : null}</span>
              </span>
            </Link>
          </li>
        )) : <li className="p-6 text-center text-[14px] text-muted">{q || filter ? "No chats match." : "No messages yet. Start a chat with anyone at your company."}</li>}
      </ul>
    </div>
  );
}
