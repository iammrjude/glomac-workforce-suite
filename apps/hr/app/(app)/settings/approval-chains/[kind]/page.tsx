import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { CHAINS, Chains } from "../view";
import { saveChain } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Edit approval chain" };

const ROLES = ["Line manager", "Head of department", "HR", "Finance", "Owner", "Hiring manager", "Payroll officer"];

/** M10: edit one approval chain. Leave a step empty to remove it. */
export default async function ChainPage({ params }: PageProps<"/settings/approval-chains/[kind]">) {
  const ctx = await requireRole(["owner", "hr"]);
  const { kind } = await params;
  const meta = CHAINS.find(([k]) => k === kind);
  if (!meta) notFound();
  const steps = ctx.company.approvalChains?.find((c) => c.kind === kind)?.steps ?? [];
  const rows = [...steps, "", ""].slice(0, Math.max(4, steps.length + 1));
  return (
    <>
      <Chains ctx={ctx} />
      <Dialog title={`${meta[1]} approvals`} sub="Requests go through each step in order. Leave a step empty to remove it." close="/settings/approval-chains" footer={<><LinkBtn href="/settings/approval-chains">Cancel</LinkBtn><Submit form="ch">Save chain</Submit></>}>
        <form id="ch" action={saveChain} className="flex flex-col gap-3">
          <input type="hidden" name="kind" value={kind} />
          {rows.map((s, i) => <div key={i} className="field"><label htmlFor={`s${i}`}>Step {i + 1}</label><select id={`s${i}`} name="step" className="inp" defaultValue={s}><option value="">— none —</option>{[...new Set([...ROLES, s].filter(Boolean))].map((r) => <option key={r}>{r}</option>)}</select></div>)}
          <p className="text-[13px] text-muted">In this version leave goes to the line manager (or HR if there is none), and payroll steps follow HR check → Finance → Owner. The chain shown here is what staff see.</p>
        </form>
      </Dialog>
    </>
  );
}
