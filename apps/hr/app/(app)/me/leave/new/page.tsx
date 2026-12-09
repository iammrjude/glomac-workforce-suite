import type { Metadata } from "next";
import { GitBranch } from "lucide-react";
import { Employee } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireEmployee } from "@/lib/session";
import { balances } from "@/lib/leave";
import { sp } from "@/lib/data";
import { MyLeave } from "../view";
import { requestLeave } from "../../actions";
import { LeaveDates } from "./dates";

export const instant = false;
export const metadata: Metadata = { title: "Request leave" };

/** M5: request leave. Opens over My leave. */
export default async function RequestLeavePage({ searchParams }: PageProps<"/me/leave/new">) {
  const ctx = await requireEmployee();
  const q = await searchParams;
  const e = ctx.employee;
  const bal = balances(ctx.company, e);
  const [manager, team] = await Promise.all([
    e.managerId ? Employee.findById(e.managerId).select("name").lean() : e.mentorId ? Employee.findById(e.mentorId).select("name").lean() : null,
    Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" }, _id: { $ne: e._id }, ...(e.managerId ? { $or: [{ managerId: e.managerId }, { _id: e.managerId }] } : { department: e.department }) }).select("name").limit(20).lean(),
  ]);
  const type = sp(q.type) || "annual";
  const chain = ctx.company.approvalChains?.find((c) => c.kind === "leave")?.steps ?? ["Line manager", "HR"];
  return (
    <>
      <MyLeave ctx={ctx} e={e} />
      <Dialog
        title="Request leave"
        close="/me/leave"
        width={600}
        footer={<><LinkBtn href="/me/leave">Cancel</LinkBtn><Submit pending="Sending…" form="leave">Send request</Submit></>}
      >
        <form id="leave" action={requestLeave} className="flex flex-col gap-4">
          <fieldset>
            <legend className="sr-only">Type of leave</legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {bal.filter((b) => b.key !== "maternity" || e.staffType === "full_time").slice(0, 4).map((b) => (
                <label key={b.key} className="cursor-pointer">
                  <input type="radio" name="type" value={b.key} defaultChecked={b.key === type} className="peer sr-only" />
                  <span className="flex h-full flex-col items-center justify-center rounded-[10px] border border-[#d5dae1] px-2 py-3 text-center peer-checked:border-teal peer-checked:bg-teal-50 peer-checked:ring-1 peer-checked:ring-teal peer-focus-visible:outline-2 peer-focus-visible:outline-teal">
                    <b className="text-[14px] text-ink">{b.name.replace(/ leave$/i, "")}</b>
                    <span className="text-[12px] text-muted">{b.paid ? `${b.left} left` : "Unpaid"}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <LeaveDates start={sp(q.start)} end={sp(q.end)} />
          <div className="field">
            <label htmlFor="cover">Who covers for you?</label>
            <select id="cover" name="cover" className="inp" defaultValue="">
              <option value="">No one needed</option>
              {team.map((t) => <option key={String(t._id)} value={t.name}>{t.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="reason">Note for your manager</label>
            <textarea id="reason" name="reason" rows={3} className="inp" defaultValue={sp(q.reason)} placeholder="Optional" maxLength={500} />
          </div>
          <div className="note navy"><GitBranch size={16} aria-hidden className="mt-0.5 flex-none" />Goes to {manager?.name ?? "your manager"}{chain.length > 1 ? `, then ${chain.slice(1).join(", then ")}` : ""}.</div>
          <input type="hidden" name="back" value="/me/leave" />
        </form>
      </Dialog>
    </>
  );
}
