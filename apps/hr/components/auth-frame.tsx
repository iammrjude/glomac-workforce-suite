import type { CSSProperties, ReactNode } from "react";
import { Award, CalendarDays, Wallet } from "lucide-react";

type Brand = { name: string; initials: string; colors?: { primary?: string | null; accent?: string | null; highlight?: string | null } | null } | null;

/** Split screen used by sign in, password and invitation screens (designs D7–D10). */
export function AuthFrame({ company, children }: { company?: Brand; children: ReactNode }) {
  const style = {
    "--brand": company?.colors?.primary ?? "#14213d",
    "--brand-accent": company?.colors?.accent ?? "#1f7a70",
    "--brand-highlight": company?.colors?.highlight ?? "#e9b949",
  } as CSSProperties;
  return (
    <div style={style} className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="flex flex-col gap-8 bg-brand px-6 py-6 text-white sm:px-10 lg:min-h-screen lg:px-8 lg:py-8 xl:px-[min(6vw,96px)]">
        <div className="flex items-center gap-3">
          <span className="grid size-9.5 place-items-center rounded-[10px] bg-brand-highlight font-display text-[15px] font-extrabold text-brand">{company?.initials ?? "WS"}</span>
          <div>
            <b className="block font-display text-[15px]">{company?.name ?? "Workforce Suite"}</b>
            <span className="block text-xs text-[#8a96ad]">People workspace</span>
          </div>
        </div>
        <div className="hidden max-w-115 lg:my-auto lg:block">
          <h2 className="text-[34px]! font-extrabold! leading-[1.15]! text-white!">Everything about your work, in one place.</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#c9d2e3]">Request leave, see your payslips, track your training and reviews — from your desk or your phone.</p>
          <ul className="mt-7 flex flex-col gap-3.5 text-sm text-navy-50">
            {[[CalendarDays, "Leave in two taps, approved by your manager"], [Wallet, "Payslips the day salaries land"], [Award, "Certificates you can share"]].map(([I, t]) => {
              const Icon = I as typeof Award;
              return <li key={t as string} className="flex items-center gap-3"><span className="grid size-7 place-items-center rounded-lg bg-white/10 text-brand-highlight"><Icon size={15} aria-hidden /></span>{t as string}</li>;
            })}
          </ul>
        </div>
        <p className="hidden text-xs text-[#8a96ad] lg:block">Powered by Workforce Suite</p>
      </aside>
      <main className="flex items-start justify-center px-5 py-10 sm:px-10 lg:items-center">
        <div className="w-full max-w-100">{children}</div>
      </main>
    </div>
  );
}
