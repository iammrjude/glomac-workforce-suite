import Link from "next/link";
import { Search } from "lucide-react";
import { Employee } from "@workforce/db";
import { Avatar } from "@/components/ui";
import { sp } from "@/lib/data";
import { getKiosk } from "@/lib/kiosk";
import { KioskFrame } from "./frame";

export const instant = false;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Kiosk start: find your name. */
export default async function KioskHome({ searchParams }: PageProps<"/kiosk">) {
  const k = await getKiosk();
  if (!k) {
    return (
      <div className="grid min-h-dvh place-items-center bg-surface p-6">
        <div className="card max-w-md p-8 text-center"><h1 className="font-display text-[22px] font-extrabold">This tablet isn’t set up</h1><p className="mt-2 text-muted">HR can turn it into a clock-in point: sign in on this tablet, open Attendance and choose “Set up a kiosk on this device”.</p><Link href="/kiosk/setup" className="btn bp mt-5">Set up this tablet</Link></div>
      </div>
    );
  }
  const q = sp((await searchParams).q).slice(0, 40);
  const filter: Record<string, unknown> = { companyId: k.company._id, status: { $ne: "exited" } };
  if (k.location) filter.location = k.location;
  if (q) filter.name = new RegExp(`(^|\\s)${esc(q)}`, "i");
  const people = await Employee.find(filter).sort({ name: 1 }).limit(q ? 24 : 60).select("name jobTitle").lean();
  return (
    <KioskFrame company={k.company} location={k.location}>
      <div className="flex w-full max-w-3xl flex-col gap-5">
        <h1 className="text-center font-display text-[26px] font-extrabold">Tap your name to clock in or out</h1>
        <form className="relative" role="search">
          <label htmlFor="q" className="sr-only">Find your name</label>
          <Search size={20} className="absolute top-1/2 left-4 -translate-y-1/2 text-muted" aria-hidden />
          <input id="q" name="q" defaultValue={q} placeholder="Type your first name" autoComplete="off" className="inp h-14 pl-12! text-[17px]" />
        </form>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((p) => <li key={String(p._id)}><Link href={`/kiosk/${p._id}`} className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-4 text-inherit no-underline active:bg-surface"><Avatar name={p.name} size={44} /><span className="min-w-0"><b className="block truncate text-[16px]">{p.name}</b><span className="block truncate text-[13px] text-muted">{p.jobTitle}</span></span></Link></li>)}
        </ul>
        {!people.length ? <p className="text-center text-muted">No one found{q ? ` called “${q}”` : " at this location"}. Ask your supervisor.</p> : null}
      </div>
    </KioskFrame>
  );
}
