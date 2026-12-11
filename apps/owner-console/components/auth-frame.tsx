import type { ReactNode } from "react";
import { BarChart3, Building2, ReceiptText } from "lucide-react";

/** Split screen for signing in to the owner console. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="flex flex-col gap-8 bg-navy px-6 py-6 text-white sm:px-10 lg:min-h-screen lg:px-8 lg:py-8 xl:px-[min(6vw,96px)]">
        <div className="flex items-center gap-3">
          <span className="grid size-9.5 place-items-center rounded-[10px] bg-gold font-display text-[15px] font-extrabold text-navy">WS</span>
          <div>
            <b className="block font-display text-[15px]">Workforce Suite</b>
            <span className="block text-xs text-[#8a96ad]">Glomac owner console</span>
          </div>
        </div>
        <div className="hidden max-w-115 lg:my-auto lg:block">
          <h2 className="text-[34px]! font-extrabold! leading-[1.15]! text-white!">Run the whole platform from one place.</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#c9d2e3]">For the Glomac team only. Client companies, invoices, plans, licences, usage and support.</p>
          <ul className="mt-7 flex flex-col gap-3.5 text-sm text-navy-50">
            {([[Building2, "Every client workspace at a glance"], [ReceiptText, "Invoices, payments and VAT"], [BarChart3, "Who uses what, and who needs help"]] as const).map(([Icon, t]) => (
              <li key={t} className="flex items-center gap-3"><span className="grid size-7 place-items-center rounded-lg bg-white/10 text-gold"><Icon size={15} aria-hidden /></span>{t}</li>
            ))}
          </ul>
        </div>
        <p className="hidden text-xs text-[#8a96ad] lg:block">Glomac staff cannot open a client’s employee data unless the client grants support access.</p>
      </aside>
      <main className="flex items-start justify-center px-5 py-10 sm:px-10 lg:items-center">
        <div className="w-full max-w-100">{children}</div>
      </main>
    </div>
  );
}
