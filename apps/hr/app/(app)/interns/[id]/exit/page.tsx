import type { Metadata } from "next";
import Link from "next/link";
import { Check, MessageSquare } from "lucide-react";
import { Card, cn, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { dshort } from "@/lib/time";
import { completeProgramme, toggleExit } from "../../actions";
import { loadIntern } from "../../load";
import { FinishSteps } from "../../steps";

export const instant = false;
export const metadata: Metadata = { title: "Exit checklist" };

/** K6: the last-day checklist, then complete the programme. */
export default async function ExitPage({ params }: PageProps<"/interns/[id]/exit">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const { id } = await params;
  const { e, doneMap } = await loadIntern(ctx, id);
  const list = e.exitChecklist ?? [];
  const n = list.filter((x) => x.done).length;
  const admin = ctx.role === "owner" || ctx.role === "hr";
  return (
    <>
      <PageHead title="Exit checklist" sub={`${e.name} · last day ${dshort(e.endDate)}`} crumbs={[{ label: "Evaluations and exit", href: "/interns/evaluations" }, { label: e.name }]} actions={<><Link href="/messages" className="btn bs"><MessageSquare size={16} aria-hidden />Message {e.name.split(" ")[0]}</Link>{admin && !e.completedAt ? <form action={completeProgramme}><input type="hidden" name="id" value={id} /><Submit pending="Completing…">Complete programme</Submit></form> : null}</>} />
      <FinishSteps id={id} on="exit" done={doneMap} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card title={`${n} of ${list.length} done`}>
          <ul className="flex flex-col gap-1">
            {list.map((x, i) => (
              <li key={i}>
                <form action={toggleExit} className="flex items-center gap-3 rounded-lg px-1.5 py-2.5 hover:bg-surface">
                  <input type="hidden" name="id" value={id} /><input type="hidden" name="i" value={i} />
                  <button type="submit" disabled={!admin || !!e.completedAt} aria-label={`${x.done ? "Untick" : "Tick"} ${x.label}`} className={cn("grid size-6 flex-none place-items-center rounded-md border-2", x.done ? "border-teal bg-teal text-white" : "border-[#c3cad5] bg-white")}>{x.done ? <Check size={14} aria-hidden /> : null}</button>
                  <span className="min-w-0 flex-1"><b className={cn("block text-[14px]", x.done && "text-muted")}>{x.label}</b>{x.detail ? <span className="text-[12.5px] text-muted">{x.detail}</span> : null}</span>
                </form>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="When it’s complete">
          <ul className="list text-[14px]">
            <li>Certificate of completion issued, with a number anyone can check</li>
            <li>A copy can be sent to {e.supervisor?.name ?? "the school supervisor"}</li>
            <li>App access switched off</li>
            <li>Record kept for 6 years, as required for staff records</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
