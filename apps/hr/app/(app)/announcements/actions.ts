"use server";

import { Announcement, Employee, notify } from "@workforce/db";
import { bool, done, fail, log, mutCtx, str } from "@/lib/actions";
import { idOrNull } from "@/lib/data";

/** E6: post an announcement (HR, owner, managers). */
export async function postAnnouncement(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const title = str(fd, "title").slice(0, 140), body = str(fd, "body").slice(0, 4000);
  const audience = str(fd, "audience") || "Everyone";
  if (title.length < 3) fail("/announcements", "Give the announcement a title.");
  if (!body) fail("/announcements", "Write the message.");
  await Announcement.create({ companyId: ctx.company._id, title, body, audience, author: ctx.employee?.name ?? ctx.user.name, pinned: bool(fd, "pinned") && ctx.role !== "manager" });
  const who = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" }, ...(audience === "Everyone" ? {} : { department: audience }) }).select("_id").lean();
  for (const w of who) await notify(ctx.company._id, w._id, `New announcement: ${title}`, "/announcements");
  await log(ctx, "Posted announcement", title);
  done("/announcements", `Posted to ${audience === "Everyone" ? "everyone" : audience}.`);
}

export async function togglePin(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  const a = id ? await Announcement.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!a) fail("/announcements", "That announcement wasn’t found.");
  a.pinned = !a.pinned;
  await a.save();
  done("/announcements", a.pinned ? "Pinned to the top." : "Unpinned.");
}

export async function deleteAnnouncement(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  if (id) await Announcement.deleteOne({ _id: id, companyId: ctx.company._id });
  await log(ctx, "Deleted announcement");
  done("/announcements", "Announcement deleted.");
}
