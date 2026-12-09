import type { Metadata } from "next";
import Link from "next/link";
import { Award, ClipboardCheck, FileSignature, UserCheck } from "lucide-react";
import { Cohort, Employee } from "@workforce/db";
import { Badge, Kpi, KpiGrid, PageHead, Table, Who } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { dshort } from "@/lib/time";
import { InternTabs } from "../tabs";
import { nowMs } from "@/lib/data";

export const instant = false;
export const metadata: Metadata = { title: "Evaluations and exit" };

/** K1: interns finishing soon and where each is in the exit steps. */
export default async function EvaluationsPage() {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const cid = ctx.company._id;
  const soon = new Date(nowMs() + 45 * 864e5);
  const filter: Record<string, unknown> = { companyId: cid, staffType: { $in: ["intern", "nysc", "apprentice"] }, $or: [{ endDate: { $lte: soon } }, { completedAt: { $gte: new Date(nowMs() - 60 * 864e5) } }] };
  if (ctx.role === "manager") filter.mentorId = ctx.employee?._id;
  const list = await Employee.find(filter).sort({ endDate: 1 }).lean();
  const cohorts = new Map((await Cohort.find({ _id: { $in: list.map((l) => l.cohortId) } }).lean()).map((c) => [String(c._id), c]));
  const evalDone = list.filter((e) => e.evaluation?.at).length, selfDone = list.filter((e) => e.selfAssessment?.at).length;
  const formsDone = list.filter((e) => e.forms?.length && e.forms.every((f) => f.schoolSignedAt || f.uploaded)).length;
  const certs = list.filter((e) => e.certificateId).length;
  const first = list.find((e) => !e.completedAt);
  const B = (ok: boolean, label = ok ? "Done" : "Waiting") => <Badge tone={ok ? "teal" : "gold"}>{label}</Badge>;
  return (
    <>
      <PageHead title="Evaluations and exit" sub={first ? `${cohorts.get(String(first.cohortId))?.name ?? "Interns"} · ends ${dshort(first.endDate)} · ${list.length} intern${list.length === 1 ? "" : "s"}` : "No one finishing in the next 6 weeks"} />
      <InternTabs on="evaluations" />
      <KpiGrid>
        <Kpi icon={ClipboardCheck} label="Mentor evaluations" value={`${evalDone} of ${list.length}`} sub={list.find((e) => !e.evaluation?.at) ? `${list.find((e) => !e.evaluation?.at)!.name}’s is next` : "All done"} />
        <Kpi icon={UserCheck} tone="navy" label="Self-assessments" value={`${selfDone} of ${list.length}`} sub={selfDone === list.length ? "All submitted" : "Some still to come"} />
        <Kpi icon={FileSignature} tone="gold" label="School forms signed" value={`${formsDone} of ${list.length}`} sub={`${list.length - formsDone} waiting for supervisors`} />
        <Kpi icon={Award} tone="green" label="Certificates issued" value={`${certs} of ${list.length}`} sub="Issued when exit is done" />
      </KpiGrid>
      <Table
        caption="Finishing soon"
        cols={[{ label: "Intern" }, { label: "Mentor evaluation" }, { label: "Self-assessment", hide: "md" }, { label: "School/ITF forms", hide: "lg" }, { label: "Exit checklist", hide: "lg" }, { label: "Certificate" }, { label: "" }]}
        rows={list.map((e) => {
          const exitDone = e.exitChecklist?.filter((x) => x.done).length ?? 0, exitAll = e.exitChecklist?.length ?? 0;
          const forms = e.forms?.length ? e.forms.every((f) => f.schoolSignedAt || f.uploaded) : false;
          const next = !e.evaluation?.at ? "evaluation" : !forms ? "forms" : !e.completedAt ? "exit" : "complete";
          return {
            key: String(e._id), href: `/interns/${e._id}/${next}`,
            cells: [<Who key="w" name={e.name} sub={`${e.department} · ${e.school || "—"}`} size={30} />, B(!!e.evaluation?.at), B(!!e.selfAssessment?.at), B(forms), exitAll ? <Badge key="x" tone={exitDone === exitAll ? "teal" : exitDone ? "gold" : "gray"}>{exitDone === exitAll ? "Done" : `${exitDone} of ${exitAll}`}</Badge> : <Badge key="x" tone="gray">Not started</Badge>, e.certificateId ? <Link key="c" href={`/certificates/${e.certificateId}`}><Badge tone="teal">Issued</Badge></Link> : <Badge key="c" tone="gray">Not yet</Badge>, <Link key="o" href={`/interns/${e._id}/${next}`} className="btn bs sm">Open</Link>],
            phone: { title: e.name, sub: `Ends ${dshort(e.endDate)} · next: ${next}`, right: e.certificateId ? <Badge tone="teal">Done</Badge> : <Badge tone="gold">In progress</Badge> },
          };
        })}
        empty="No interns are finishing in the next 6 weeks."
      />
    </>
  );
}
