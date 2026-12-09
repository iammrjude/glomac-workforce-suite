import type { Metadata } from "next";
import { Employee } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { sp, staffLabel } from "@/lib/data";
import { getCtx } from "@/lib/session";
import MessagesPage from "../page";
import { startChat } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "New message" };

/** Start a chat or a group. */
export default async function NewChatPage(props: PageProps<"/messages/new">) {
  const ctx = await getCtx();
  const group = sp((await props.searchParams).group) === "1";
  const people = ctx.employee ? await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" }, _id: { $ne: ctx.employee._id } }).sort({ name: 1 }).select("name jobTitle staffType").lean() : [];
  return (
    <>
      <MessagesPage params={props.params as never} searchParams={Promise.resolve({})} />
      <Dialog title={group ? "New group" : "New message"} close="/messages" footer={<><LinkBtn href="/messages">Cancel</LinkBtn><Submit form="nc">{group ? "Create group" : "Start chat"}</Submit></>}>
        <form id="nc" action={startChat} className="flex flex-col gap-4">
          {group ? (
            <>
              <div className="field"><label htmlFor="name">Group name</label><input id="name" name="name" required maxLength={60} className="inp" placeholder="e.g. Ikeja warehouse" /></div>
              <fieldset><legend className="mb-2 text-[13px] font-semibold text-ink">People</legend>
                <ul className="max-h-72 overflow-y-auto rounded-[10px] border border-line">{people.map((p) => <li key={String(p._id)} className="border-b border-[#eef0f3] last:border-0"><label className="flex cursor-pointer items-center gap-3 px-3 py-2.5"><input type="checkbox" name="to" value={String(p._id)} className="size-4 accent-teal" /><span className="min-w-0"><b className="block text-[14px]">{p.name}</b><span className="text-[12.5px] text-muted">{[p.jobTitle, staffLabel(p.staffType)].filter(Boolean).join(" · ")}</span></span></label></li>)}</ul>
              </fieldset>
            </>
          ) : (
            <div className="field"><label htmlFor="to">To</label><select id="to" name="to" required className="inp" defaultValue=""><option value="" disabled>Choose a person</option>{people.map((p) => <option key={String(p._id)} value={String(p._id)}>{p.name}{p.jobTitle ? ` · ${p.jobTitle}` : ""}</option>)}</select></div>
          )}
          <div className="field"><label htmlFor="body">Message (optional)</label><textarea id="body" name="body" rows={3} maxLength={4000} className="inp" /></div>
        </form>
      </Dialog>
    </>
  );
}
