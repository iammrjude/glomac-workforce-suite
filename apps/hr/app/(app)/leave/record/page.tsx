import type { Metadata } from "next";
import { Employee } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { LeaveRequests } from "../view";
import { LeaveDates } from "../../me/leave/new/dates";
import { recordLeave } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Record leave" };

/** HR records leave for someone, for example sick leave reported by phone. */
export default async function RecordLeavePage() {
  const ctx = await requireRole(["owner", "hr"]);
  const people = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).select("name").sort({ name: 1 }).lean();
  return (
    <>
      <LeaveRequests ctx={ctx} show="" />
      <Dialog title="Record leave" sub="Saved as approved and taken off their balance" close="/leave" footer={<><LinkBtn href="/leave">Cancel</LinkBtn><Submit form="rec">Record leave</Submit></>}>
        <form id="rec" action={recordLeave} className="flex flex-col gap-4">
          <div className="field"><label htmlFor="employeeId">Person</label><select id="employeeId" name="employeeId" className="inp" required defaultValue=""><option value="" disabled>Choose a person</option>{people.map((p) => <option key={String(p._id)} value={String(p._id)}>{p.name}</option>)}</select></div>
          <div className="field"><label htmlFor="type">Type</label><select id="type" name="type" className="inp">{(ctx.company.leaveTypes ?? []).map((t) => <option key={t.key} value={t.key ?? ""}>{t.name}</option>)}</select></div>
          <LeaveDates />
          <div className="field"><label htmlFor="reason">Note</label><input id="reason" name="reason" className="inp" placeholder="Optional, for example “phoned in sick”" /></div>
        </form>
      </Dialog>
    </>
  );
}
