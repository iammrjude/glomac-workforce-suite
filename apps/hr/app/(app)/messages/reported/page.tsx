import type { Metadata } from "next";
import { Flag } from "lucide-react";
import { Employee, Message } from "@workforce/db";
import { Card, Empty, PageHead, Table } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { ago } from "@/lib/time";
import { clearReport } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Reported messages" };

/** HR sees only messages someone reported, never whole chats. */
export default async function ReportedPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const list = await Message.find({ companyId: ctx.company._id, reported: true }).sort({ updatedAt: -1 }).limit(100).lean();
  const names = new Map((await Employee.find({ _id: { $in: list.map((m) => m.senderId) } }).select("name").lean()).map((p) => [String(p._id), p.name]));
  return (
    <>
      <PageHead title="Reported messages" sub="Messages staff flagged for HR. You see only the reported message, not the rest of the chat." crumbs={[{ label: "Messages", href: "/messages" }]} />
      {list.length ? (
        <Card pad={false}>
          <Table caption="Reported messages" cols={[{ label: "From" }, { label: "Message" }, { label: "Sent", hide: "md" }, { label: "" }]}
            rows={list.map((m) => {
              const act = <form action={clearReport}><input type="hidden" name="mid" value={String(m._id)} /><Submit small variant="s">Mark as dealt with</Submit></form>;
              return { key: String(m._id), cells: [names.get(String(m.senderId)) ?? "Former staff", <span key="b" className="block max-w-xl whitespace-pre-wrap">{m.body}</span>, ago(m.createdAt as Date), act], phone: { title: names.get(String(m.senderId)) ?? "Former staff", sub: m.body, meta: act } };
            })} />
        </Card>
      ) : <Empty icon={Flag} title="Nothing reported" text="When someone reports a message, it shows here." />}
    </>
  );
}
