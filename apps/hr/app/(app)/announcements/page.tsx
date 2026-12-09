import type { Metadata } from "next";
import { Megaphone, Pin, Trash2 } from "lucide-react";
import { Announcement } from "@workforce/db";
import { Badge, Card, Empty, PageHead } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/client";
import { getCtx } from "@/lib/session";
import { dshort } from "@/lib/time";
import { deleteAnnouncement, postAnnouncement, togglePin } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Announcements" };

/** E6: company news and policies. Staff read; HR, owner and managers post. */
export default async function AnnouncementsPage() {
  const ctx = await getCtx();
  const dept = ctx.employee?.department;
  const canPost = ["owner", "hr", "manager"].includes(ctx.role);
  const admin = ctx.role === "owner" || ctx.role === "hr";
  const list = await Announcement.find({ companyId: ctx.company._id, ...(admin || ctx.role === "auditor" ? {} : { audience: { $in: ["Everyone", dept ?? ""] } }) }).sort({ pinned: -1, createdAt: -1 }).limit(50).lean();
  const depts = ctx.company.departments ?? [];
  const pinned = list.filter((a) => a.pinned), rest = list.filter((a) => !a.pinned);
  const Item = ({ a }: { a: (typeof list)[number] }) => (
    <article className="card">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px]">{a.title}</h2>
        {admin ? (
          <div className="flex flex-none gap-1">
            <form action={togglePin}><input type="hidden" name="id" value={String(a._id)} /><button type="submit" aria-label={a.pinned ? "Unpin" : "Pin to the top"} className={`grid size-8 place-items-center rounded-lg hover:bg-surface ${a.pinned ? "text-teal" : "text-muted"}`}><Pin size={16} aria-hidden /></button></form>
            <form action={deleteAnnouncement}><input type="hidden" name="id" value={String(a._id)} /><ConfirmSubmit variant="s" message={`Delete “${a.title}”?`}><Trash2 size={14} aria-hidden /><span className="sr-only">Delete</span></ConfirmSubmit></form>
          </div>
        ) : null}
      </div>
      <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-[#3a4456]">{a.body}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-muted"><Badge tone="navy">{a.audience}</Badge>By {a.author} · {dshort(a.createdAt as Date)}</div>
    </article>
  );
  return (
    <>
      <PageHead title="Announcements" sub="Company news and policies" />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {pinned.length ? <div className="sec-title">Pinned</div> : null}
          {pinned.map((a) => <Item key={String(a._id)} a={a} />)}
          {pinned.length && rest.length ? <div className="sec-title mt-2">Earlier</div> : null}
          {rest.map((a) => <Item key={String(a._id)} a={a} />)}
          {!list.length ? <Empty icon={Megaphone} title="No announcements yet" text={canPost ? "Post the first one using the form." : "Company news will show here."} /> : null}
        </div>
        {canPost ? (
          <Card title="New announcement">
            <form action={postAnnouncement} className="flex flex-col gap-3.5">
              <div className="field"><label htmlFor="title">Title</label><input id="title" name="title" required maxLength={140} className="inp" placeholder="What’s it about?" /></div>
              <div className="field"><label htmlFor="body">Message</label><textarea id="body" name="body" required rows={5} className="inp" placeholder="Write your message" /></div>
              <div className="field"><label htmlFor="audience">Who sees it</label><select id="audience" name="audience" className="inp" defaultValue={ctx.role === "manager" && dept ? dept : "Everyone"}>{ctx.role !== "manager" ? <option>Everyone</option> : null}{(ctx.role === "manager" ? [dept ?? ""] : depts).filter(Boolean).map((d) => <option key={d}>{d}</option>)}</select></div>
              {admin ? <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" name="pinned" className="size-4 accent-teal" />Pin to the top</label> : null}
              <Submit>Post</Submit>
            </form>
          </Card>
        ) : null}
      </div>
    </>
  );
}
