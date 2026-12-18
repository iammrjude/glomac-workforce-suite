// apps/hr/app/(app)/people/[id]/edit/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Employee } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { idOrNull } from "@/lib/data";
import { Profile } from "../view";
import { PersonFields } from "../../form-fields";
import { updateEmployee } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Edit employee" };

const day = (d?: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

/** M2: edit someone's record in a side drawer over their profile. */
export default async function EditEmployeePage({ params }: PageProps<"/people/[id]/edit">) {
  const ctx = await requireRole(["owner", "hr"]);
  const { id } = await params;
  const oid = idOrNull(id);
  const e = oid ? await Employee.findOne({ _id: oid, companyId: ctx.company._id }).lean() : null;
  if (!e) notFound();
  const managers = (await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" }, _id: { $ne: e._id }, staffType: { $nin: ["intern", "nysc", "casual"] } }).select("name").sort({ name: 1 }).lean()).map((m) => ({ id: String(m._id), name: m.name }));
  const v: Record<string, string> = {
    name: e.name, email: e.email ?? "", phone: e.phone ?? "", staffType: e.staffType ?? "", department: e.department ?? "", jobTitle: e.jobTitle ?? "", managerId: e.managerId ? String(e.managerId) : "",
    location: e.location ?? "", startDate: day(e.startDate), endDate: day(e.endDate), status: e.status ?? "active", dateOfBirth: day(e.dateOfBirth), monthlyGross: String(e.monthlyGross ?? ""),
    bankName: e.bankName ?? "", accountLast4: e.accountLast4 ?? "", pfa: e.pfa ?? "", school: e.school ?? "", course: e.course ?? "", address: e.address ?? "", emergencyContact: e.emergencyContact ?? "", clockAnywhere: e.clockAnywhere ? "1" : "",
  };
  return (
    <>
      <Profile ctx={ctx} id={id} tab="" />
      <Dialog drawer title={`Edit ${e.name}`} sub={`${e.staffNo} · changes are saved to the history`} close={`/people/${id}`} width={640} footer={<><LinkBtn href={`/people/${id}`}>Cancel</LinkBtn><Submit form="edit">Save changes</Submit></>}>
        <form id="edit" action={updateEmployee} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={id} />
          <PersonFields company={ctx.company} managers={managers} v={v} edit />
        </form>
      </Dialog>
    </>
  );
}
