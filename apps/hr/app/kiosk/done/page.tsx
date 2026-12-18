// apps/hr/app/kiosk/done/page.tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, LogOut } from "lucide-react";
import { Employee, rulesOf } from "@workforce/db";
import { hm, week } from "@/lib/clock";
import { firstName, idOrNull, nowMs, sp } from "@/lib/data";
import { getKiosk } from "@/lib/kiosk";
import { tshort } from "@/lib/time";
import { KioskFrame } from "../frame";

export const instant = false;

/** Kiosk: done. Goes back to the start by itself. */
export default async function KioskDone({ searchParams }: PageProps<"/kiosk/done">) {
  const k = await getKiosk();
  if (!k) redirect("/kiosk");
  const q = await searchParams;
  const id = idOrNull(sp(q.id));
  const e = id ? await Employee.findOne({ _id: id, companyId: k.company._id }).select("name").lean() : null;
  if (!e) redirect("/kiosk");
  const kind = sp(q.kind), at = new Date(sp(q.at) || nowMs());
  const w = await week(k.company._id, e._id);
  const diff = Number(sp(q.diff) || 0), mins = Number(sp(q.mins) || 0);
  const note = kind === "in" ? (diff > rulesOf(k.company).lateAfterMinutes ? `${diff} minutes late` : diff < 0 ? `${-diff} minutes early` : "On time") : kind === "out" ? `${hm(mins)} today` : "You’ve already clocked in and out today";
  return (
    <KioskFrame company={k.company} location={k.location}>
      <meta httpEquiv="refresh" content="6;url=/kiosk" />
      <div className="card flex w-full max-w-xl flex-col items-center gap-4 p-8 text-center">
        <span className="grid size-20 place-items-center rounded-full bg-teal-50 text-teal">{kind === "out" ? <LogOut size={38} aria-hidden /> : <CheckCircle2 size={38} aria-hidden />}</span>
        <h1 className="font-display text-[26px] font-extrabold">{kind === "in" ? `You’re clocked in, ${firstName(e.name)}` : kind === "out" ? `See you tomorrow, ${firstName(e.name)}` : `Hello again, ${firstName(e.name)}`}</h1>
        <p className="text-[16px] text-[#3a4456]">{kind !== "done" ? `${kind === "in" ? "In" : "Out"} at ${tshort(at)} · ` : ""}{note}</p>
        <dl className="grid w-full grid-cols-2 gap-3"><div className="rounded-xl bg-surface p-4"><dt className="text-[13px] text-muted">This week</dt><dd className="font-display text-[22px] font-bold">{w.days} day{w.days === 1 ? "" : "s"}</dd></div><div className="rounded-xl bg-surface p-4"><dt className="text-[13px] text-muted">Hours so far</dt><dd className="font-display text-[22px] font-bold">{w.hours} h</dd></div></dl>
        <p className="text-[13px] text-muted">This screen goes back to the start in a few seconds.</p>
        <Link href="/kiosk" className="btn bp h-14 w-full text-[17px]">Done</Link>
      </div>
    </KioskFrame>
  );
}
