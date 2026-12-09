import type { ReactNode } from "react";
import { connection } from "next/server";
import { WifiOff } from "lucide-react";
import { tshort } from "@/lib/time";

/** The tablet frame: company, location and the time. */
export async function KioskFrame({ company, location, children }: { company: { name: string; initials?: string | null; colors?: { primary?: string | null; highlight?: string | null } | null }; location: string; children: ReactNode }) {
  await connection();
  const now = new Date();
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="flex flex-wrap items-center gap-3 px-5 py-4 text-white sm:px-8" style={{ background: company.colors?.primary ?? "#14213D" }}>
        <span className="grid size-11 place-items-center rounded-[10px] font-display font-extrabold" style={{ background: company.colors?.highlight ?? "#E9B949", color: company.colors?.primary ?? "#14213D" }}>{company.initials}</span>
        <span className="min-w-0 flex-1"><b className="block font-display text-[17px]">{company.name}</b><span className="text-[13px] text-white/75">{location || "All locations"} · Clock-in point</span></span>
        <span className="text-right"><b className="block font-display text-[22px] tabular-nums">{tshort(now)}</b><span className="text-[13px] text-white/75">{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" })}</span></span>
      </header>
      <main className="flex flex-1 flex-col items-center px-4 py-6 sm:px-8 sm:py-10">{children}</main>
      <footer className="flex items-center justify-center gap-2 p-3 text-[12.5px] text-muted"><WifiOff size={14} aria-hidden />This tablet needs an internet connection. If it’s offline, tell your supervisor so they can record your time.</footer>
    </div>
  );
}
