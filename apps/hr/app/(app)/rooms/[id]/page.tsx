import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MeetingRoom } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { ConfirmSubmit, Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { idOrNull } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { deleteRoom, saveRoom } from "../actions";
import { Rooms, TOOL } from "../view";

export const instant = false;
export const metadata: Metadata = { title: "Meeting room" };

const local = (d?: Date | null) => (d ? new Date(new Date(d).getTime() + 3600e3).toISOString().slice(0, 16) : "");

/** Add (id = "new") or edit a meeting room. */
export default async function RoomPage({ params }: PageProps<"/rooms/[id]">) {
  const ctx = await requireRole(["owner", "hr", "manager"]);
  const { id } = await params;
  const r = id === "new" ? null : await MeetingRoom.findOne({ _id: idOrNull(id), companyId: ctx.company._id }).lean();
  if (id !== "new" && !r) notFound();
  return (
    <>
      <Rooms ctx={ctx} />
      <Dialog title={r ? `Edit ${r.name}` : "Add a room"} close="/rooms" footer={<><LinkBtn href="/rooms">Cancel</LinkBtn><Submit form="room">Save room</Submit></>}>
        <form id="room" action={saveRoom} className="flex flex-col gap-4">
          {r ? <input type="hidden" name="id" value={String(r._id)} /> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field"><label htmlFor="name">Room name</label><input id="name" name="name" required className="inp" defaultValue={r?.name ?? ""} /></div>
            <div className="field"><label htmlFor="department">Who it’s for</label><input id="department" name="department" className="inp" defaultValue={r?.department ?? ""} list="depts" /><datalist id="depts">{["Everyone", ...(ctx.company.departments ?? [])].map((d) => <option key={d} value={d} />)}</datalist></div>
          </div>
          <div className="field"><label htmlFor="tool">Opens in</label><select id="tool" name="tool" className="inp" defaultValue={r?.tool ?? "meet"}>{Object.entries(TOOL).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="link">Room link</label><input id="link" name="link" type="url" className="inp" defaultValue={r?.link ?? ""} placeholder="https://meet.google.com/…" /><span className="hint">Create a permanent meeting in Meet, Zoom or Teams and paste its link</span></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field"><label htmlFor="nextTitle">Next meeting</label><input id="nextTitle" name="nextTitle" className="inp" defaultValue={r?.nextTitle ?? ""} placeholder="e.g. Weekly stand-up" /></div>
            <div className="field"><label htmlFor="nextMeeting">When (Lagos time)</label><input id="nextMeeting" name="nextMeeting" type="datetime-local" className="inp" defaultValue={local(r?.nextMeeting)} /></div>
          </div>
        </form>
        {r && ctx.role !== "manager" ? <form action={deleteRoom} className="mt-4"><input type="hidden" name="id" value={String(r._id)} /><ConfirmSubmit message={`Remove ${r.name}? The meeting link itself isn’t deleted.`}>Remove room</ConfirmSubmit></form> : null}
      </Dialog>
    </>
  );
}
