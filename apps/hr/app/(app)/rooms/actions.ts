"use server";

import { MeetingRoom } from "@workforce/db";
import { done, fail, log, mutCtx, str } from "@/lib/actions";
import { idOrNull } from "@/lib/data";

const HOSTS: Record<string, RegExp> = { meet: /^https:\/\/meet\.google\.com\//, zoom: /^https:\/\/([a-z0-9-]+\.)?zoom\.us\//, teams: /^https:\/\/teams\.(microsoft|live)\.com\// };

/** A datetime-local value typed in Lagos time (UTC+1, no daylight saving). */
function lagos(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(`${v}:00+01:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Add or change a meeting room. HR and managers can do this. */
export async function saveRoom(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const id = idOrNull(str(fd, "id"));
  const back = id ? `/rooms/${id}` : "/rooms/new";
  const tool = (["meet", "zoom", "teams"] as const).find((t) => t === str(fd, "tool")) ?? "meet";
  const link = str(fd, "link");
  if (!str(fd, "name")) fail(back, "Give the room a name.");
  if (link && !HOSTS[tool]!.test(link)) fail(back, `That doesn’t look like a ${tool === "meet" ? "Google Meet" : tool === "zoom" ? "Zoom" : "Microsoft Teams"} link.`);
  const data = { name: str(fd, "name").slice(0, 60), department: str(fd, "department").slice(0, 60), tool, link, nextTitle: str(fd, "nextTitle").slice(0, 80), nextMeeting: lagos(str(fd, "nextMeeting")) };
  if (id) await MeetingRoom.updateOne({ _id: id, companyId: ctx.company._id }, { $set: data });
  else await MeetingRoom.create({ ...data, companyId: ctx.company._id });
  await log(ctx, id ? "Changed meeting room" : "Added meeting room", data.name);
  done("/rooms", "Room saved.");
}

export async function deleteRoom(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  await MeetingRoom.deleteOne({ _id: idOrNull(str(fd, "id")), companyId: ctx.company._id });
  done("/rooms", "Room removed.");
}
