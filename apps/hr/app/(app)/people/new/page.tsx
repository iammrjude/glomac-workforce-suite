import type { Metadata } from "next";
import { CircleCheck } from "lucide-react";
import { Employee } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { sp } from "@/lib/data";
import { PeopleList } from "../list";
import { PersonFields } from "../form-fields";
import { createEmployee } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Add employee" };

/** M1: add one person. Opens over the employee list. */
export default async function AddEmployeePage({ searchParams }: PageProps<"/people/new">) {
  const ctx = await requireRole(["owner", "hr"]);
  const q = await searchParams;
  const v = Object.fromEntries(Object.entries(q).map(([k, val]) => [k, sp(val)]));
  const managers = (await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" }, staffType: { $nin: ["intern", "nysc", "casual"] } }).select("name").sort({ name: 1 }).lean()).map((m) => ({ id: String(m._id), name: m.name }));
  return (
    <>
      <PeopleList ctx={ctx} query={{ q: "", type: "", dept: "", loc: "", status: "", page: 1 }} />
      <Dialog
        title="Add employee"
        sub="Required: name, staff type, department and job title"
        close="/people"
        width={720}
        footer={<><LinkBtn href="/people">Cancel</LinkBtn><Submit variant="s" form="add" name="next" value="another">Save and add another</Submit><Submit form="add" pending="Adding…">Add employee</Submit></>}
      >
        <form id="add" action={createEmployee} className="flex flex-col gap-4">
          <PersonFields company={ctx.company} managers={managers} v={v} />
          <div className="note teal"><CircleCheck size={16} aria-hidden className="mt-0.5 flex-none" />Each staff type brings its own rules: probation, leave days, pension, NHF and PAYE. The onboarding checklist starts automatically.</div>
          <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" name="invite" defaultChecked className="size-4 accent-teal" />Create an app invitation now</label>
        </form>
      </Dialog>
    </>
  );
}
