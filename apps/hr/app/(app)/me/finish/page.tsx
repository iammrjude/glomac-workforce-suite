import type { Metadata } from "next";
import Link from "next/link";
import { Check, Clock } from "lucide-react";
import { Card, cn, PageHead } from "@/components/ui";
import { requireEmployee } from "@/lib/session";
import { dlong } from "@/lib/time";

export const instant = false;
export const metadata: Metadata = { title: "Finishing your internship" };

/** K8: the intern's own view of their last steps. */
export default async function FinishPage() {
  const ctx = await requireEmployee();
  const e = ctx.employee;
  const forms = !!e.forms?.length && e.forms.every((f) => f.schoolSignedAt || f.uploaded);
  const steps: Array<[string, boolean, string, string?]> = [
    ["Write your self-assessment", !!e.selfAssessment?.at, e.selfAssessment?.at ? `Submitted ${dlong(e.selfAssessment.at)}` : "About 10 minutes", "/me/self-assessment"],
    ["Mentor’s final evaluation", !!e.evaluation?.at, e.evaluation?.at ? `Done by ${e.evaluation.by}` : "Your mentor does this"],
    ["School forms", forms, forms ? "Signed" : `Waiting for ${e.supervisor?.name ?? "your school supervisor"} to sign`],
    ...(e.exitChecklist ?? []).filter((x) => /return|survey/i.test(x.label ?? "")).map((x): [string, boolean, string] => [x.label ?? "", !!x.done, x.detail ?? ""]),
    ["Download your certificate", !!e.certificateId, e.certificateId ? "Ready" : "Ready when all steps are done", e.certificateId ? `/certificates/${e.certificateId}` : undefined],
  ];
  return (
    <>
      <PageHead title="Finishing your internship" sub={`${e.endDate ? `Last day ${dlong(e.endDate)} · ` : ""}well done, ${e.name.split(" ")[0]}!`} />
      <Card title="Your last steps">
        <ul className="flex flex-col gap-1">
          {steps.map(([t, ok, sub, href]) => {
            const body = <span className="flex items-center gap-3 rounded-lg px-2 py-3"><span className={cn("grid size-7 flex-none place-items-center rounded-full", ok ? "bg-teal text-white" : "bg-[#eef0f3] text-muted")}>{ok ? <Check size={15} aria-hidden /> : <Clock size={14} aria-hidden />}</span><span className="min-w-0"><b className="block text-[14px] text-ink">{t}</b><span className="text-[12.5px] text-muted">{sub}</span></span></span>;
            return <li key={t}>{href ? <Link href={href} className="block text-inherit no-underline hover:bg-surface">{body}</Link> : body}</li>;
          })}
        </ul>
      </Card>
      {e.evaluation?.recommendation && /recommend/i.test(e.evaluation.recommendation) && !/no /i.test(e.evaluation.recommendation) ? <div className="note teal">Your mentor recommended you. HR may contact you about future roles at {ctx.company.name}.</div> : null}
    </>
  );
}
