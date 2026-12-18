// apps/hr/app/(app)/payroll/[period]/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Check, CircleCheck, Download, FileText, Lock, TriangleAlert } from "lucide-react";
import { canSendBackPayroll, Employee, payrollStepRule, Payslip, PayrollRun } from "@workforce/db";
import { Badge, Card, cn, Kpi, KpiGrid, PageHead, Table, Who } from "@/components/ui";
import { Submit } from "@/components/client";
import { naira, nairaShort, staffLabel } from "@/lib/data";
import { remittances, STEPS } from "@/lib/payroll";
import { getCtx } from "@/lib/session";
import { canSeePayroll, payrollActor } from "@/lib/payroll-actor";
import { dlong, dshort, period, tshort } from "@/lib/time";
import { advancePayroll, sendBackPayroll } from "../../approvals/actions";
import { markFiled, markPaid } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Payroll run" };

/** G6 (being approved), N1 (approved, ready to pay) and N2 (paid and locked). */
export default async function PayrollRunPage({ params }: PageProps<"/payroll/[period]">) {
  const ctx = await getCtx();
  if (!canSeePayroll(ctx)) redirect("/no-access");
  const { period: p } = await params;
  if (!/^\d{4}-\d{2}$/.test(p)) notFound();
  const run = await PayrollRun.findOne({ companyId: ctx.company._id, period: p }).lean();
  if (!run) notFound();
  const slips = await Payslip.find({ runId: run._id }).lean();
  const people = new Map((await Employee.find({ _id: { $in: slips.map((s) => s.employeeId) } }).select("name jobTitle staffType bankName accountLast4").lean()).map((e) => [String(e._id), e]));
  const prev = await PayrollRun.findOne({ companyId: ctx.company._id, period: { $lt: p } }).sort({ period: -1 }).lean();
  const prevSlips = prev ? new Map((await Payslip.find({ runId: prev._id }).select("employeeId gross").lean()).map((s) => [String(s.employeeId), s.gross ?? 0])) : new Map<string, number>();
  const changes = slips.filter((s) => { const was = prevSlips.get(String(s.employeeId)); return was === undefined || Math.abs((s.gross ?? 0) - was) > 1; }).map((s) => { const was = prevSlips.get(String(s.employeeId)); const n = people.get(String(s.employeeId))?.name ?? "Someone"; return was === undefined ? `${n} is new on this payroll` : `${n}’s gross pay is ${(((s.gross ?? 0) - was) / was * 100).toFixed(0)}% ${(s.gross ?? 0) > was ? "higher" : "lower"} than last month`; });
  const noBank = slips.filter((s) => !people.get(String(s.employeeId))?.bankName).map((s) => people.get(String(s.employeeId))?.name);
  const idx = STEPS.findIndex((s) => s.key === run.status);
  const when = (step: string) => run.history.filter((h) => h.step === step || h.step?.startsWith(`${step}:`)).pop();
  const nhf = slips.reduce((a, s) => a + (s.nhf ?? 0), 0);
  const wht = slips.reduce((a, s) => a + (s.wht ?? 0), 0);
  const rem = remittances(p, run, nhf, ctx.company.state ?? "Lagos");
  const canAct = ctx.role === "owner" || ctx.role === "hr";
  /* Who may do the next step: see packages/db/src/payroll-rules.ts */
  const actor = await payrollActor(ctx, run.preparedById);
  const rule = payrollStepRule(run.status, actor);
  const mayAdvance = rule.can && run.status !== "owner_approved" && run.status !== "paid";
  const mayBack = canSendBackPayroll(run.status, actor);
  const next = rule.label;
  const approver = when("owner_approved");
  const sub = run.status === "paid" ? `Paid on ${dlong(run.paidAt ?? run.payDate)}${run.bankRef ? ` · bank reference ${run.bankRef}` : ""}` : run.status === "owner_approved" ? `Approved by ${approver?.by ?? "the owner"} ${approver?.at ? `on ${dshort(approver.at)} at ${tshort(approver.at)}` : ""} · ready to pay` : `Pay date ${dlong(run.payDate)} · ${run.headcount} people`;
  const file = (kind: string) => `/api/export/payroll/${p}?kind=${kind}`;

  return (
    <>
      <PageHead
        title={`${period(p)} payroll`}
        sub={sub}
        crumbs={[{ label: "Payroll", href: "/payroll" }, { label: period(p) }]}
        actions={<><a href={file("bank")} className="btn bs"><Download size={16} aria-hidden />Payment schedule</a><a href={file("payslips")} className="btn bs"><FileText size={16} aria-hidden />Payroll report</a></>}
      />
      {run.status === "owner_approved" ? <div className="note teal"><CircleCheck size={16} aria-hidden className="mt-0.5 flex-none" /><span><b>Fully approved.</b> Send the payments through your bank, then mark the run as paid. Payslips go to staff when you do.</span></div> : null}
      {run.status === "paid" ? <div className="note teal"><Lock size={16} aria-hidden className="mt-0.5 flex-none" /><span><b>Paid and locked.</b> {slips.length} payslips are in staff members’ apps.</span></div> : null}
      <ol className="card grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {STEPS.map((s, i) => {
          const h = when(s.key);
          const doneStep = i <= idx && (i < idx || run.status === "paid" || s.key === "draft");
          return (
            <li key={s.key} className="flex items-start gap-2.5">
              <span className={cn("grid size-7 flex-none place-items-center rounded-full text-[12px] font-bold", doneStep ? "bg-teal text-white" : i === idx + 1 ? "bg-navy text-white" : "bg-[#eef0f3] text-muted")}>{doneStep ? <Check size={14} aria-hidden /> : i + 1}</span>
              <span className="min-w-0"><b className="block text-[13.5px]">{s.label}</b><span className="text-[12px] text-muted">{h ? `${h.by} · ${dshort(h.at)}` : s.key === "paid" ? `Due ${dshort(run.payDate)}` : "Waiting"}</span></span>
            </li>
          );
        })}
      </ol>
      {run.status === "paid" ? (
        <KpiGrid>
          <Kpi label="Net paid" value={naira(run.net)} sub={`${run.headcount} transfers`} />
          <Kpi tone="navy" label="Payslips" value={slips.length} sub="In each person’s app" />
          <Kpi tone="gold" label="Employer costs" value={nairaShort((run.gross ?? 0) * 0.9 * 0.1 + (run.gross ?? 0) * 0.01)} sub="Pension 10%, NSITF 1%" />
          <Kpi tone="green" label="Remittances filed" value={`${run.remittances?.length ?? 0} of 4`} sub={rem.find((r) => !run.remittances?.some((x) => x.key === r.key)) ? `${rem.find((r) => !run.remittances?.some((x) => x.key === r.key))!.name.split(" ")[0]} due ${dshort(rem.find((r) => !run.remittances?.some((x) => x.key === r.key))!.due)}` : "All filed"} />
        </KpiGrid>
      ) : (
        <KpiGrid cols={5}>
          <Kpi label="Gross pay" value={nairaShort(run.gross)} sub={`${run.headcount} people`} />
          <Kpi tone="gold" label="PAYE tax" value={nairaShort(run.paye)} sub={`Due by ${dshort(rem[0]!.due)}`} />
          <Kpi tone="navy" label="Pension (8%)" value={nairaShort(run.pension)} sub={`Employer adds ${nairaShort((run.gross ?? 0) * 0.09)}`} />
          <Kpi tone="plum" label="NHF, WHT and other" value={nairaShort(nhf + wht + Math.max(0, run.deductions - run.paye - run.pension - nhf - wht))} sub="NHF 2.5% · WHT 5%" />
          <Kpi tone="green" label="Net to bank" value={nairaShort(run.net)} sub={`${run.headcount} transfers`} />
        </KpiGrid>
      )}
      {run.status !== "paid" && (changes.length || noBank.length) ? <div className="note"><TriangleAlert size={16} aria-hidden className="mt-0.5 flex-none" /><span><b>{changes.length + (noBank.length ? 1 : 0)} thing{changes.length + (noBank.length ? 1 : 0) === 1 ? "" : "s"} to check:</b> {[...changes.slice(0, 4), noBank.length ? `${noBank.length} without bank details (${noBank.slice(0, 3).join(", ")})` : ""].filter(Boolean).join(". ")}.</span></div> : null}

      {run.status === "owner_approved" && canAct ? (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card title="Files for this run">
            <ul className="list">
              {[["bank", "Payment schedule", `${run.headcount} payments · ${naira(run.net)} · check against your bank’s bulk upload`], ["payslips", "Payroll report", `${slips.length} people, every amount`], ["pension", "Pension schedule", `By PFA · ${naira(rem[1]!.amount)}`], ["paye", "PAYE schedule", `For ${ctx.company.state ?? "Lagos"} IRS · ${naira(run.paye)}`]].map(([k, t, d]) => (
                <li key={k} className="justify-between"><span className="min-w-0"><b className="block text-[14px]">{t}</b><span className="text-[12.5px] text-muted">{d}</span></span><a href={file(k!)} className="btn bs sm"><Download size={14} aria-hidden />Download</a></li>
              ))}
            </ul>
          </Card>
          <Card title="Mark as paid" sub="Once the bank confirms the transfers. This locks the run and releases payslips.">
            <form action={markPaid} className="flex flex-col gap-3">
              <input type="hidden" name="run" value={String(run._id)} />
              <div className="field"><label htmlFor="bankRef">Bank reference</label><input id="bankRef" name="bankRef" required className="inp" placeholder="e.g. GTB-BLK-2611-0042" /></div>
              <Submit icon={<Check size={16} aria-hidden />} className="self-start">Mark as paid</Submit>
            </form>
          </Card>
        </div>
      ) : null}
      {mayAdvance ? (
        <form className="card flex flex-col gap-3 md:flex-row md:items-end">
          <input type="hidden" name="run" value={String(run._id)} /><input type="hidden" name="back" value={`/payroll/${p}`} />
          <div className="field flex-1"><label htmlFor="comment">Comment</label><input id="comment" name="comment" className="inp" placeholder="Optional — visible to everyone in the chain" /></div>
          <div className="flex gap-2.5">{mayBack ? <Submit variant="d" formAction={sendBackPayroll}>Send back</Submit> : null}<Submit icon={<Check size={16} aria-hidden />} formAction={advancePayroll}>{next}</Submit></div>
        </form>
      ) : run.status !== "paid" && run.status !== "owner_approved" ? <p className="text-[13px] text-muted">{rule.reason ?? rule.waiting}</p> : null}

      {run.status === "paid" ? (
        <Card title="Statutory remittances" pad={false}>
          <Table
            cols={[{ label: "Remittance" }, { label: "Amount", num: true }, { label: "Due" }, { label: "Status" }, { label: "" }]}
            rows={rem.map((r) => {
              const f = run.remittances?.find((x) => x.key === r.key);
              return {
                key: r.key,
                cells: [<b key="n">{r.name}</b>, naira(r.amount), dshort(r.due), f ? <Badge key="s" tone="teal">Filed {dshort(f.filedAt)}</Badge> : <Badge key="s" tone={r.due < new Date() ? "coral" : "gold"}>Not filed</Badge>, !f && canAct ? <form key="f" action={markFiled}><input type="hidden" name="run" value={String(run._id)} /><input type="hidden" name="key" value={r.key} /><Submit small variant="s">Mark filed</Submit></form> : null],
                phone: { title: r.name, sub: `${naira(r.amount)} · due ${dshort(r.due)}`, right: f ? <Badge tone="teal">Filed</Badge> : <Badge tone="gold">Not filed</Badge>, meta: !f && canAct ? <form action={markFiled}><input type="hidden" name="run" value={String(run._id)} /><input type="hidden" name="key" value={r.key} /><Submit small variant="s">Mark filed</Submit></form> : undefined },
              };
            })}
          />
        </Card>
      ) : null}

      <Card title="Everyone on this run" pad={false}>
        <Table
          caption="Payslips"
          cols={[{ label: "Person" }, { label: "Type", hide: "lg" }, { label: "Gross", num: true }, { label: "PAYE", num: true, hide: "md" }, { label: "Pension", num: true, hide: "lg" }, { label: "NHF", num: true, hide: "lg" }, { label: "WHT", num: true, hide: "lg" }, { label: "Net pay", num: true }, { label: "" }]}
          rows={slips.sort((a, b) => (people.get(String(a.employeeId))?.name ?? "").localeCompare(people.get(String(b.employeeId))?.name ?? "")).map((s) => {
            const e = people.get(String(s.employeeId));
            const d = (v?: number | null) => (v ? naira(v) : "—");
            return {
              key: String(s._id), href: `/payroll/payslips/${s._id}`,
              cells: [<Who key="w" name={e?.name ?? "Former staff"} sub={e?.jobTitle} size={30} />, staffLabel(e?.staffType), naira(s.gross), d(s.paye), d(s.pension), d(s.nhf), d(s.wht), <b key="n">{naira(s.net)}</b>, null],
              phone: { title: e?.name ?? "Former staff", sub: `Gross ${naira(s.gross)} · PAYE ${d(s.paye)}`, right: <b className="tabular-nums">{naira(s.net)}</b> },
            };
          })}
          footer={<div className="flex justify-between border-t border-line bg-[#f8f9fb] px-3.5 py-3 text-[14px] font-bold"><span>Total</span><span className="tabular-nums">{naira(run.net)} net</span></div>}
          empty="Nobody is on this run. Check that people have a monthly gross set."
        />
      </Card>
      <p className="text-[12.5px] text-muted">PAYE uses the Nigeria Tax Act 2025 bands with rent relief; people on the minimum wage (₦70,000) or less pay none. Have your accountant confirm the figures before paying. <Link href="/settings/salary">How pay is split</Link></p>
    </>
  );
}
