import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, PageHead } from "@/components/ui";
import type { Ctx } from "@/lib/session";

export const CHAINS: Array<[string, string, string]> = [["leave", "Leave", "Who approves time off"], ["payroll", "Payroll", "Who checks and signs off each month’s pay"], ["hiring", "Hiring and offers", "Who approves new roles and offer letters"]];

/** L3: approval chains. */
export function Chains({ ctx }: { ctx: Ctx }) {
  return (
    <>
      <PageHead title="Approval chains" sub="Who approves what, in order" crumbs={[{ label: "Settings" }]} />
      <div className="grid gap-4 md:grid-cols-3">
        {CHAINS.map(([k, t, d]) => {
          const steps = ctx.company.approvalChains?.find((c) => c.kind === k)?.steps ?? [];
          return (
            <Card key={k} title={t} sub={d} action={<Link href={`/settings/approval-chains/${k}`}>Edit</Link>}>
              <ol className="flex flex-wrap items-center gap-2 text-[13px]">{steps.map((s, i) => <li key={i} className="flex items-center gap-2"><span className="rounded-full bg-navy-50 px-3 py-1 font-semibold text-navy-700">{i + 1}. {s}</span>{i < steps.length - 1 ? <ArrowRight size={14} className="text-muted" aria-hidden /> : null}</li>)}</ol>
            </Card>
          );
        })}
      </div>
    </>
  );
}
