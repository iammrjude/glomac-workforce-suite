import "server-only";
import { Conversation, Employee, Message } from "@workforce/db";
import type { Types } from "mongoose";

export type Chat = { id: string; title: string; group: boolean; others: Array<{ _id: Types.ObjectId; name: string; jobTitle?: string | null; staffType?: string | null }>; last?: { body: string; at: Date; mine: boolean; from: string }; unread: number };

/** The signed-in person's chats, newest first. */
export async function chats(companyId: Types.ObjectId, eid: Types.ObjectId): Promise<Chat[]> {
  const convos = await Conversation.find({ companyId, participants: eid }).sort({ lastMessageAt: -1 }).limit(60).lean();
  const ids = [...new Set(convos.flatMap((c) => c.participants.map(String)))];
  const people = new Map((await Employee.find({ _id: { $in: ids } }).select("name jobTitle staffType").lean()).map((p) => [String(p._id), p]));
  const lasts = await Message.aggregate<{ _id: Types.ObjectId; body: string; at: Date; sender: Types.ObjectId }>([
    { $match: { conversationId: { $in: convos.map((c) => c._id) } } }, { $sort: { createdAt: -1 } },
    { $group: { _id: "$conversationId", body: { $first: "$body" }, at: { $first: "$createdAt" }, sender: { $first: "$senderId" } } },
  ]);
  const unread = await Message.aggregate<{ _id: Types.ObjectId; n: number }>([
    { $match: { conversationId: { $in: convos.map((c) => c._id) }, senderId: { $ne: eid }, readBy: { $ne: eid } } }, { $group: { _id: "$conversationId", n: { $sum: 1 } } },
  ]);
  const L = new Map(lasts.map((l) => [String(l._id), l])), U = new Map(unread.map((u) => [String(u._id), u.n]));
  return convos.map((c) => {
    const others = c.participants.filter((p) => String(p) !== String(eid)).map((p) => people.get(String(p))).filter((p) => !!p);
    const l = L.get(String(c._id));
    const group = !!c.name || others.length > 1;
    return {
      id: String(c._id), group, others,
      title: c.name || others.map((o) => o.name).join(", ") || "Just you",
      last: l ? { body: l.body, at: l.at, mine: String(l.sender) === String(eid), from: people.get(String(l.sender))?.name.split(" ")[0] ?? "" } : undefined,
      unread: U.get(String(c._id)) ?? 0,
    };
  });
}
