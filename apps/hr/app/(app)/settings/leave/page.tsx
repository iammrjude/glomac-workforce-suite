import type { Metadata } from "next";
import { Card, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { publicHolidays } from "@/lib/holidays";
import { requireRole } from "@/lib/session";
import { saveLeaveTypes } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Leave policies" };

/** L4: leave types, allowances and public holidays. */
export default async function LeavePoliciesPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const types = [...(ctx.company.leaveTypes ?? []), { key: "", name: "", days: 0, paid: true }];
  const y = new Date().getUTCFullYear();
  return (
    <form action={saveLeaveTypes} className="flex flex-col gap-5">
      <PageHead title="Leave policies" sub="Leave types, allowances and public holidays" crumbs={[{ label: "Settings" }]} actions={<Submit>Save changes</Submit>} />
      <Card title="Leave types" sub="Annual leave can also be set per staff type in Staff types. Add a row for a new type.">
        <div className="tw rounded-[10px]!">
          <table className="t">
            <thead><tr><th>Leave type</th><th className="num">Days a year</th><th>Paid</th></tr></thead>
            <tbody>{types.map((t, i) => <tr key={i}><td><input type="hidden" name="key" value={t.key ?? ""} /><label><span className="sr-only">Name</span><input name="name" className="inp h-9!" defaultValue={t.name ?? ""} placeholder={i === types.length - 1 ? "New leave type" : ""} /></label></td><td className="num"><label><span className="sr-only">Days</span><input name="days" type="number" min={0} max={365} className="inp h-9! w-24" defaultValue={t.days ?? 0} /></label></td><td><label className="flex items-center gap-2"><input type="checkbox" name="paid" value={i} defaultChecked={t.paid !== false} className="size-4 accent-teal" /><span className="text-[13px]">Paid</span></label></td></tr>)}</tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-muted">Under the Labour Act workers get at least 6 working days of annual leave after 12 months, and women get 12 weeks of maternity leave. Many companies give more.</p>
      </Card>
      <Card title={`Public holidays ${y}`} sub="Fixed-date holidays, Good Friday and Easter Monday. Eid and Maulud are added when the Federal Government announces them.">
        <ul className="grid gap-2 sm:grid-cols-2">{publicHolidays(y).map((h) => <li key={h.name} className="flex justify-between rounded-lg bg-surface px-3 py-2 text-[14px]"><span>{h.name}</span><span className="text-muted">{h.date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}</span></li>)}</ul>
      </Card>
    </form>
  );
}
