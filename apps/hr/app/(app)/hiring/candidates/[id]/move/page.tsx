import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Application, Employee, JOB_STAGES } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { Avatar, LinkBtn } from "@/components/ui";
import { idOrNull, nowMs, STAGE_LABEL } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { CandidateView } from "../view";
import { moveCandidate } from "../../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Move candidate" };

/** M4: move a candidate to another stage; choosing Interview books one. */
export default async function MoveCandidatePage({ params }: PageProps<"/hiring/candidates/[id]/move">) {
  const ctx = await requireRole(["owner", "hr", "manager"]);
  const { id } = await params;
  const oid = idOrNull(id);
  const a = oid ? await Application.findOne({ _id: oid, companyId: ctx.company._id }).lean() : null;
  if (!a) notFound();
  const staff = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" }, staffType: { $nin: ["intern", "nysc", "casual"] } }).select("name").sort({ name: 1 }).lean();
  const nextStage = JOB_STAGES[Math.min(JOB_STAGES.indexOf(a.stage as (typeof JOB_STAGES)[number]) + 1, 4)] ?? "screening";
  const close = `/hiring/candidates/${id}`;
  const tomorrow = new Date(nowMs() + 864e5).toISOString().slice(0, 10);
  return (
    <>
      <CandidateView ctx={ctx} id={id} />
      <Dialog title="Move candidate" close={close} footer={<><LinkBtn href={close}>Cancel</LinkBtn><Submit form="mv">Move</Submit></>}>
        <form id="mv" action={moveCandidate} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={close} />
          <div className="flex items-center gap-3"><Avatar name={a.name} size={40} /><div><b className="block text-[15px]">{a.name}</b><span className="text-[13px] text-muted">Now in {STAGE_LABEL[a.stage] ?? a.stage}</span></div></div>
          <fieldset className="flex flex-col gap-2"><legend className="mb-2 text-[13px] font-semibold">Move to</legend>
            <div className="flex flex-wrap gap-2">
              {JOB_STAGES.filter((s) => s !== a.stage && s !== "applied").map((s) => (
                <label key={s} className="cursor-pointer"><input type="radio" name="stage" value={s} defaultChecked={s === nextStage} className="peer sr-only" /><span className="chip peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-teal">{STAGE_LABEL[s]}</span></label>
              ))}
            </div>
          </fieldset>
          <div className="rounded-xl border border-line p-4">
            <div className="mb-3 text-[13px] font-semibold">If you choose Interview, book it now (optional)</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="field"><label htmlFor="date">Interview date</label><input id="date" name="date" type="date" min={tomorrow} className="inp" /></div>
              <div className="field"><label htmlFor="time">Time</label><input id="time" name="time" type="time" className="inp" defaultValue="10:00" /></div>
              <div className="field"><label htmlFor="format">Format</label><select id="format" name="format" className="inp"><option>Panel interview</option><option>Phone screen</option><option>Google Meet</option><option>In person</option></select></div>
              <div className="field"><label htmlFor="panel">Panel</label><select id="panel" name="panel" multiple size={3} className="inp h-auto! py-1">{staff.map((s) => <option key={String(s._id)} value={String(s._id)}>{s.name}</option>)}</select><span className="hint">Hold Ctrl (or ⌘) to pick more than one</span></div>
            </div>
          </div>
        </form>
      </Dialog>
    </>
  );
}
