import { CalendarClock, ExternalLink, Pencil, Plus, Video } from "lucide-react";
import { MeetingRoom } from "@workforce/db";
import { Badge, Card, Empty, LinkBtn, PageHead } from "@/components/ui";
import type { Ctx } from "@/lib/session";
import { tshort } from "@/lib/time";
import { nowMs } from "@/lib/data";

export const TOOL: Record<string, [string, string]> = { meet: ["Google Meet", "teal"], zoom: ["Zoom", "navy"], teams: ["Microsoft Teams", "purple"] };
const when = (d: Date) => `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" })} · ${tshort(d)}`;

/** C2: an online room for each team. */
export async function Rooms({ ctx }: { ctx: Ctx }) {
  const rooms = await MeetingRoom.find({ companyId: ctx.company._id }).sort({ name: 1 }).lean();
  const edit = ["owner", "hr", "manager"].includes(ctx.role);
  const now = nowMs();
  const soon = rooms.filter((r) => r.nextMeeting && new Date(r.nextMeeting).getTime() > now - 36e5).sort((a, b) => +new Date(a.nextMeeting!) - +new Date(b.nextMeeting!));
  return (
    <>
      <PageHead title="Meeting rooms" sub="An online room for every team. Each room opens in Google Meet, Zoom or Microsoft Teams." actions={edit ? <LinkBtn variant="p" href="/rooms/new" icon={Plus}>Add room</LinkBtn> : null} />
      {rooms.length ? (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {rooms.map((r) => {
              const [tool, tone] = TOOL[r.tool ?? "meet"]!;
              return (
                <Card key={String(r._id)}>
                  <div className="flex items-center justify-between gap-2"><Badge tone={tone}>{tool}</Badge>{edit ? <a href={`/rooms/${r._id}`} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface" aria-label={`Edit ${r.name}`}><Pencil size={15} aria-hidden /></a> : null}</div>
                  <h3 className="mt-2 font-display text-[16px] font-bold">{r.name}</h3>
                  <p className="text-[13px] text-muted">{r.department}</p>
                  <p className="mt-3 flex items-center gap-1.5 text-[13px] text-[#3a4456]"><CalendarClock size={15} className="text-muted" aria-hidden />{r.nextMeeting && r.nextTitle ? <>Next: {r.nextTitle} · {when(new Date(r.nextMeeting))}</> : "Nothing booked"}</p>
                  {r.link ? <a href={r.link} target="_blank" rel="noopener noreferrer" className="btn bp mt-4 w-full"><Video size={16} aria-hidden />Join room<ExternalLink size={14} aria-hidden /></a> : <p className="mt-4 rounded-lg bg-surface px-3 py-2 text-[13px] text-muted">No link yet{edit ? ". Edit the room to add one." : "."}</p>}
                </Card>
              );
            })}
          </div>
          <Card title="Coming up">
            {soon.length ? <ol className="list text-[14px]">{soon.map((r) => <li key={String(r._id)} className="flex-col items-start! gap-0.5!"><b>{r.nextTitle}</b><span className="text-[12.5px] text-muted">{when(new Date(r.nextMeeting!))} · {r.name}</span></li>)}</ol> : <p className="text-[14px] text-muted">No meetings booked.</p>}
          </Card>
        </div>
      ) : <Empty icon={Video} title="No rooms yet" text="Add a room for each team with its Google Meet, Zoom or Teams link." action={edit ? <LinkBtn variant="p" href="/rooms/new" icon={Plus}>Add room</LinkBtn> : null} />}
    </>
  );
}
