// apps/hr/app/kiosk/[id]/page.tsx
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Employee } from "@workforce/db";
import { Avatar, Note } from "@/components/ui";
import { PinPad } from "@/components/kiosk-pad";
import { KioskCamera } from "@/components/clock-capture";
import { rulesOf } from "@workforce/db";
import { idOrNull, sp, staffLabel } from "@/lib/data";
import { getKiosk } from "@/lib/kiosk";
import { kioskClock } from "../actions";
import { KioskFrame } from "../frame";

export const instant = false;

/** Kiosk: confirm it's you and enter your PIN. */
export default async function KioskPin({ params, searchParams }: PageProps<"/kiosk/[id]">) {
  const k = await getKiosk();
  if (!k) redirect("/kiosk");
  const id = idOrNull((await params).id);
  const e = id ? await Employee.findOne({ _id: id, companyId: k.company._id, status: { $ne: "exited" } }).select("name jobTitle staffType staffNo managerId kioskTries").lean() : null;
  if (!e) notFound();
  const q = await searchParams;
  const sup = e.managerId ? (await Employee.findById(e.managerId).select("name").lean())?.name : undefined;
  const locked = sp(q.locked) === "1" || (e.kioskTries ?? 0) >= 3;
  const wrong = sp(q.wrong);
  return (
    <KioskFrame company={k.company} location={k.location}>
      <div className="grid w-full max-w-4xl items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="card flex flex-col items-center gap-3 p-6 text-center">
          <Avatar name={e.name} size={80} />
          <h1 className="font-display text-[24px] font-extrabold">{e.name}</h1>
          <p className="text-[14px] text-muted">{[e.jobTitle, staffLabel(e.staffType), e.staffNo].filter(Boolean).join(" · ")}</p>
          {sup ? <p className="text-[14px]"><span className="text-muted">Supervisor </span><b>{sup}</b></p> : null}
          <Link href="/kiosk" className="btn bs mt-2"><ArrowLeft size={16} aria-hidden />Not you? Go back</Link>
        </div>
        <form action={kioskClock} className="card flex flex-col gap-4 p-6">
          <input type="hidden" name="id" value={String(e._id)} />
          {locked ? <Note tone="coral">Too many wrong PINs. Ask {sup ?? "your supervisor"} or HR to give you a new PIN.</Note> : wrong ? <Note tone="coral">That PIN didn’t match. {wrong} {wrong === "1" ? "try" : "tries"} left.</Note> : null}
          {rulesOf(k.company).kioskPhoto && !locked ? <KioskCamera /> : null}
          <PinPad key={`${wrong}-${locked}`} disabled={locked} />
        </form>
      </div>
    </KioskFrame>
  );
}
