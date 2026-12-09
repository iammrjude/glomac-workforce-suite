import type { Metadata } from "next";
import { Employee } from "@workforce/db";
import { Card, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { renameDepartment, saveOrg } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Departments and locations" };

/** L2: departments (with their heads and headcount) and locations. */
export default async function OrgPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const people = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" } }).select("name department location managerId jobTitle").lean();
  const depts = ctx.company.departments ?? [];
  const head = (d: string) => people.filter((p) => p.department === d).find((p) => /head|lead|manager|director/i.test(p.jobTitle ?? ""))?.name;
  return (
    <>
      <PageHead title="Departments and locations" sub="Your company structure" crumbs={[{ label: "Settings" }]} />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Departments">
          <ul className="list">
            {depts.map((d) => (
              <li key={d} className="flex-wrap justify-between">
                <span className="min-w-0"><b className="block text-[14px]">{d}</b><span className="text-[12.5px] text-muted">{head(d) ? `Head: ${head(d)} · ` : ""}{people.filter((p) => p.department === d).length} people</span></span>
                <details><summary className="cursor-pointer text-[13px] font-semibold text-teal">Rename</summary><form action={renameDepartment} className="mt-2 flex gap-2"><input type="hidden" name="from" value={d} /><label><span className="sr-only">New name for {d}</span><input name="to" defaultValue={d} className="inp h-9! w-40" /></label><Submit small>Save</Submit></form></details>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Edit lists" sub="One per line">
          <form action={saveOrg} className="flex flex-col gap-4">
            <div className="field"><label htmlFor="departments">Departments</label><textarea id="departments" name="departments" rows={8} className="inp" defaultValue={depts.join("\n")} /></div>
            <div className="field"><label htmlFor="locations">Locations</label><textarea id="locations" name="locations" rows={4} className="inp" defaultValue={(ctx.company.locations ?? []).join("\n")} /><span className="hint">Offices, warehouses and sites where people clock in</span></div>
            <Submit className="self-start">Save structure</Submit>
          </form>
        </Card>
      </div>
    </>
  );
}
