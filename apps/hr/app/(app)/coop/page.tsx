import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CoopMember } from "@workforce/db";
import { Card, Kpi, KpiGrid, LinkBtn, Note, PageHead, Table } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/client";
import { naira, sp } from "@/lib/data";
import { getCtx } from "@/lib/session";
import { dlong, period } from "@/lib/time";
import { changeRate, joinCoop, leaveCoop } from "./actions";
import { eligibleFrom, isEligible, MONTHS, saved } from "./rules";

export const instant = false;
export const metadata: Metadata = { title: "Cooperative" };

function Rates({ gross, current }: { gross: number; current?: number }) {
  const opts = [5, 10, 15, 20];
  const other = current && !opts.includes(current);
  return (
    <fieldset><legend className="mb-2 text-[14px] font-semibold text-ink">How much of your salary?</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {opts.map((r) => <label key={r} className="flex cursor-pointer flex-col items-center rounded-[10px] border border-line p-3 has-checked:border-teal has-checked:bg-teal-50"><input type="radio" name="rate" value={r} defaultChecked={(current ?? 10) === r} className="sr-only" /><b className="font-display text-[18px]">{r}%</b><span className="text-[12px] text-muted">{naira(gross * r / 100)}</span></label>)}
        <label className="flex cursor-pointer flex-col items-center rounded-[10px] border border-line p-3 has-checked:border-teal has-checked:bg-teal-50"><input type="radio" name="rate" value="other" defaultChecked={!!other} className="sr-only" /><b className="font-display text-[18px]">Other</b><span className="sr-only">percent</span><input name="other" type="number" min={1} max={50} step={0.5} defaultValue={other ? current : ""} aria-label="Other percentage" className="inp mt-1 h-8! w-20 text-center" /></label>
      </div>
    </fieldset>
  );
}

/** C3: the Glomac staff cooperative, for the member themselves. */
export default async function CoopPage({ searchParams }: PageProps<"/coop">) {
  const ctx = await getCtx();
  if (!ctx.company.isGlomac || !(ctx.company.modules ?? []).includes("coop")) notFound();
  const emp = ctx.employee;
  if (!emp) return <><PageHead title="Glomac Cooperative" /><Note>Your account isn’t linked to a staff record. Ask HR.</Note></>;
  const m = await CoopMember.findOne({ companyId: ctx.company._id, employeeId: emp._id }).lean();
  const gross = emp.monthlyGross ?? 0;
  const app = process.env.NEXT_PUBLIC_COOP_URL;
  const change = sp((await searchParams).change) === "1";

  if (!m || m.status === "left" || change) {
    const pct = m?.percent ?? 10;
    return (
      <form action={m && m.status !== "left" ? changeRate : joinCoop} className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <PageHead title={m && m.status !== "left" ? "Change my rate" : "Join the Glomac Cooperative"} sub="Optional · only for Glomac staff" />
        <p className="text-[15px] text-[#3a4456]">Put aside part of your salary every month. After {MONTHS} months you can take up to <b>double what you’ve saved</b>: for example, save ₦100,000 and take ₦200,000.</p>
        <Card><Rates gross={gross} current={m?.percent} /></Card>
        <Card title="What this means for you">
          <dl className="kv"><div><dt>Your monthly salary</dt><dd>{naira(gross)}</dd></div><div><dt>Deducted each month ({pct}%)</dt><dd>{naira(gross * pct / 100)}</dd></div><div><dt>Saved after {MONTHS} months</dt><dd>{naira(gross * pct / 100 * MONTHS)}</dd></div><div><dt>You can then take up to</dt><dd className="font-bold text-teal">{naira(gross * pct / 100 * MONTHS * 2)}</dd></div></dl>
          <p className="mt-2 text-[12.5px] text-muted">Worked out at {pct}%. If you pick another rate, the amounts change in the same way.</p>
        </Card>
        {m && m.status !== "left" ? null : (
          <div className="flex flex-col gap-3">
            <label className="flex items-start gap-3 text-[14px]"><input type="checkbox" name="agree" required className="mt-1 size-4 accent-teal" />I agree that the rate I chose is deducted from my salary every month and paid to the Glomac Cooperative, until I change or stop it.</label>
            <label className="flex items-start gap-3 text-[14px]"><input type="checkbox" name="rules" required className="mt-1 size-4 accent-teal" />I have read the cooperative’s rules.</label>
          </div>
        )}
        <p className="text-[13px] text-muted">Joining is your choice. Nothing is deducted unless you join, and you can change your rate or leave at any time from this page.</p>
        <div className="flex flex-wrap justify-end gap-2"><LinkBtn href={change ? "/coop" : "/dashboard"}>{change ? "Cancel" : "Not now"}</LinkBtn><Submit>{m && m.status !== "left" ? "Save my rate" : "Join the cooperative"}</Submit></div>
      </form>
    );
  }

  const total = saved(m);
  const from = eligibleFrom(m.joinedAt ?? new Date());
  const ok = isEligible(m);
  let run = 0;
  const rows = [...(m.contributions ?? [])].map((c) => ({ ...c, total: (run += c.amount ?? 0) })).reverse();
  return (
    <>
      <PageHead title="Glomac Cooperative" sub={`Member since ${(m.joinedAt ?? new Date()).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}${m.status === "paused" ? " · paused" : ""}`} actions={<><LinkBtn href="/coop?change=1">Change my rate</LinkBtn>{app ? <a className="btn bp" href={app} target="_blank" rel="noopener noreferrer">Open the Cooperative app</a> : null}</>} />
      <Note tone={ok ? "teal" : "navy"}>{ok ? `You can take up to ${naira(total * 2)}. You’ve saved ${naira(total)} through payroll.` : `From ${dlong(from)} you can take up to double what you’ve saved by then.`} Withdrawals are requested and paid by the cooperative{app ? " in its app" : ""}, not through payroll.</Note>
      <KpiGrid>
        <Kpi label="My contribution" value={`${m.percent}%`} sub={`${naira(gross * m.percent / 100)} a month`} />
        <Kpi label="Contributed so far" value={naira(total)} sub={`${m.contributions?.length ?? 0} months, through payroll`} />
        <Kpi label="Can take from" value={ok ? "Now" : dlong(from)} sub={`After ${MONTHS} months of saving`} tone="gold" />
        <Kpi label="Amount available" value={ok ? naira(total * 2) : "—"} sub="Double what you put in" tone="navy" />
      </KpiGrid>
      <Card pad={false} title="Deductions from my salary">
        <Table caption="Cooperative deductions" empty="Nothing deducted yet. Your first deduction comes with the next payroll."
          cols={[{ label: "Payroll month" }, { label: "Deducted", num: true }, { label: "Running total", num: true }]}
          rows={rows.map((c) => ({ key: c.period ?? "", cells: [period(c.period ?? ""), naira(c.amount), naira(c.total)], phone: { title: period(c.period ?? ""), sub: `${naira(c.amount)} · total ${naira(c.total)}` } }))} />
      </Card>
      <form action={leaveCoop} className="self-start"><ConfirmSubmit variant="s" message="Stop your cooperative deductions from the next payroll? Your savings stay with the cooperative.">Stop my deductions</ConfirmSubmit></form>
    </>
  );
}
