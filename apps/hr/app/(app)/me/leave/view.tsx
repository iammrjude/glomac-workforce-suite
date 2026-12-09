import { CalendarDays, CalendarPlus } from "lucide-react";
import { LeaveRequest } from "@workforce/db";
import { Badge, Card, LinkBtn, PageHead, Table } from "@/components/ui";
import { ConfirmSubmit } from "@/components/client";
import { holidaysLeft } from "@/lib/holidays";
import { balances } from "@/lib/leave";
import type { Ctx } from "@/lib/session";
import type { EmployeeDoc } from "@workforce/db";
import { cap, range } from "@/lib/time";
import { cancelLeave } from "../actions";

/** B3: my balances, my requests and the public holidays left this year. */
export async function MyLeave({ ctx, e }: { ctx: Ctx; e: EmployeeDoc }) {
  const reqs = await LeaveRequest.find({ companyId: ctx.company._id, employeeId: e._id, status: { $ne: "cancelled" } }).sort({ start: -1 }).limit(30).lean();
  const bal = balances(ctx.company, e).filter((b) => b.paid && b.key !== "maternity").slice(0, 4);
  const hols = holidaysLeft();
  const year = new Date().getFullYear();
  const status = (s: string) => (s === "approved" ? <Badge tone="teal">Approved</Badge> : s === "rejected" ? <Badge tone="coral">Declined</Badge> : <Badge tone="gold">Waiting</Badge>);
  return (
    <>
      <PageHead
        title="My leave"
        sub={`${year} leave year · resets 1 January`}
        actions={<><LinkBtn href="/leave/calendar" icon={CalendarDays}>Team calendar</LinkBtn><LinkBtn variant="p" href="/me/leave/new" icon={CalendarPlus}>Request leave</LinkBtn></>}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {bal.map((b) => (
          <div key={b.key} className="card">
            <div className="text-[13px] text-muted">{b.name}</div>
            <div className="mt-2 flex items-baseline gap-1.5"><span className="font-display text-[30px] font-extrabold text-navy">{b.left}</span><span className="text-[13px] text-muted">of {b.days} days</span></div>
            <div className="bar mt-3"><i style={{ width: `${b.days ? (b.left / b.days) * 100 : 0}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title="My requests" pad={false}>
          <Table
            cols={[{ label: "Request" }, { label: "Days" }, { label: "Status" }, { label: "" }]}
            rows={reqs.map((r) => ({
              key: String(r._id),
              cells: [
                <span key="r"><b className="font-semibold">{cap(r.type)}</b> · {range(r.start, r.end)} {new Date(r.start).getFullYear()}</span>,
                `${r.days} day${r.days === 1 ? "" : "s"}`,
                <span key="s" className="flex flex-wrap items-center gap-2">{status(r.status)}{r.status === "pending" ? null : r.decidedBy ? <span className="text-[12px] text-muted">{r.decidedBy}</span> : null}</span>,
                r.status === "pending" ? <form key="c" action={cancelLeave}><input type="hidden" name="id" value={String(r._id)} /><ConfirmSubmit message="Cancel this leave request?" variant="s">Cancel</ConfirmSubmit></form> : "",
              ],
              phone: { title: `${cap(r.type)} · ${range(r.start, r.end)}`, sub: `${r.days} day${r.days === 1 ? "" : "s"}`, right: status(r.status), meta: r.status === "pending" ? <form action={cancelLeave}><input type="hidden" name="id" value={String(r._id)} /><ConfirmSubmit message="Cancel this leave request?" variant="s">Cancel request</ConfirmSubmit></form> : undefined },
            }))}
            empty="You haven’t asked for any leave yet."
          />
        </Card>
        <Card title="Public holidays left this year">
          {hols.length ? <ul className="list">{hols.map((h) => <li key={h.name} className="justify-between text-[14px]"><span>{h.name}</span><span className="text-muted">{h.date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}</span></li>)}</ul> : <p className="text-[14px] text-muted">No more public holidays this year.</p>}
          <p className="mt-4 text-[12.5px] text-muted">Eid and Maulud dates are added when the Federal Government announces them.</p>
        </Card>
      </div>
    </>
  );
}
