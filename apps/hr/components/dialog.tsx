import Link from "next/link";
import type { ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";
import { cn } from "./ui";

/**
 * A dialog screen (designs M1–M11). It has its own address so links and the back button work;
 * on laptops it floats over a dimmed page, on phones it fills the screen.
 */
export function Dialog({ title, sub, close, children, footer, width = 560, icon: I, tone = "teal", drawer }: {
  title: ReactNode; sub?: ReactNode; close: string; children: ReactNode; footer?: ReactNode; width?: number; icon?: LucideIcon; tone?: "teal" | "coral" | "gold"; drawer?: boolean;
}) {
  const iconTone = { teal: "bg-teal-50 text-teal", coral: "bg-coral-50 text-coral", gold: "bg-gold-50 text-gold-800" }[tone];
  return (
    <div className="fixed inset-0 z-50 flex max-md:overflow-y-auto max-md:bg-white md:items-start md:justify-center md:overflow-y-auto md:bg-[rgb(20_33_61/.45)] md:p-6 md:pt-[6vh]" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
      <Link href={close} aria-hidden tabIndex={-1} className="absolute inset-0 hidden cursor-default md:block" />
      <div
        className={cn(
          "relative flex min-h-full w-full flex-col bg-white md:min-h-0 md:rounded-2xl md:shadow-[0_24px_60px_rgb(16_24_40/.25)]",
          drawer && "md:fixed md:inset-y-0 md:right-0 md:mt-0 md:rounded-none md:rounded-l-2xl",
        )}
        style={{ maxWidth: width }}
      >
        <div className="sticky top-0 z-10 flex items-start gap-3 border-b border-line bg-white px-5 py-4 md:static md:rounded-t-2xl md:px-6">
          {I ? <span className={cn("grid size-10 shrink-0 place-items-center rounded-[10px]", iconTone)}><I size={20} aria-hidden /></span> : null}
          <div className="min-w-0 flex-1">
            <h2 id="dlg-title" className="text-lg!">{title}</h2>
            {sub ? <p className="mt-0.5 text-[13px] text-muted">{sub}</p> : null}
          </div>
          <Link href={close} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface"><X size={18} aria-hidden /></Link>
        </div>
        <div className={cn("flex-1 overflow-y-auto px-5 py-5 md:px-6", drawer && "md:overflow-y-auto")}>{children}</div>
        {footer ? <div className="sticky bottom-0 flex flex-wrap justify-end gap-2.5 border-t border-line bg-white px-5 py-4 md:static md:rounded-b-2xl md:px-6">{footer}</div> : null}
      </div>
    </div>
  );
}

/** Design M11: confirm a risky action. Put the action form in `children`. */
export function ConfirmBox({ title, text, close, children }: { title: string; text: ReactNode; close: string; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgb(20_33_61/.45)] p-0 md:items-start md:p-6 md:pt-[8vh]" role="alertdialog" aria-modal="true" aria-labelledby="cf-title">
      <div className="w-full max-w-110 rounded-t-2xl bg-white p-6 shadow-[0_24px_60px_rgb(16_24_40/.25)] md:rounded-2xl">
        <span className="grid size-11 place-items-center rounded-xl bg-coral-50 text-coral" aria-hidden>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01" /></svg>
        </span>
        <h2 id="cf-title" className="mt-4 text-lg!">{title}</h2>
        <div className="mt-2 text-sm text-muted">{text}</div>
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <Link href={close} className="btn bs">Cancel</Link>
          {children}
        </div>
      </div>
    </div>
  );
}
