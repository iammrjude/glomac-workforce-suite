"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Check, Copy, Printer, X } from "lucide-react";

/** Submit button that shows it is working while the form is saving. */
export function Submit({ children, variant = "p", pending = "Saving…", className, name, value, icon: I, small, formAction, disabled, form }: {
  children: ReactNode; variant?: "p" | "n" | "s" | "d" | "g" | "danger"; pending?: string; className?: string; name?: string; value?: string;
  icon?: ReactNode; small?: boolean; formAction?: (fd: FormData) => void | Promise<void>; disabled?: boolean; form?: string;
}) {
  const s = useFormStatus();
  const v = { p: "bp", n: "bn", s: "bs", d: "bd", g: "bg", danger: "bdanger" }[variant];
  return (
    <button type="submit" form={form} name={name} value={value} formAction={formAction} disabled={s.pending || disabled} aria-disabled={s.pending || disabled} className={`btn ${v} ${small ? "sm" : ""} ${className ?? ""}`}>
      {I}
      {s.pending ? pending : children}
    </button>
  );
}

/**
 * Toast (design M12): reads ?ok= or ?err= from the address, shows it bottom-left for 6 seconds,
 * then tidies the address.
 */
export function Toast() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const ok = params.get("ok");
  const err = params.get("err");
  const text = err ?? ok;
  const key = `${path}|${text}`;
  const [hidden, setHidden] = useState<string | null>(null);

  useEffect(() => {
    if (!text) return;
    const tidy = () => {
      setHidden(key);
      const next = new URLSearchParams(window.location.search);
      next.delete("ok");
      next.delete("err");
      const q = next.toString();
      router.replace(`${window.location.pathname}${q ? `?${q}` : ""}${window.location.hash}`, { scroll: false });
    };
    const t = setTimeout(tidy, 6000);
    return () => clearTimeout(t);
  }, [key, text, router]);

  if (!text || hidden === key) return null;
  const bad = !!err;
  return (
    <div role={bad ? "alert" : "status"} className="fixed bottom-20 left-4 right-4 z-60 flex max-w-105 items-start gap-3 rounded-xl bg-navy px-4 py-3.5 text-white shadow-[0_12px_32px_rgb(16_24_40/.25)] md:bottom-6 md:left-6 md:right-auto">
      {bad ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#f0a48c]" aria-hidden /> : <Check size={18} className="mt-0.5 shrink-0 text-[#7fd1c4]" aria-hidden />}
      <p className="min-w-0 flex-1 text-sm font-semibold">{text}</p>
      <button type="button" onClick={() => setHidden(key)} aria-label="Dismiss" className="text-[#c9d2e3] hover:text-white"><X size={16} aria-hidden /></button>
    </div>
  );
}

export function CopyButton({ text, children = "Copy link", small = true }: { text: string; children?: ReactNode; small?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={`btn bs ${small ? "sm" : ""}`} onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* the link is still shown on screen */ }
    }}>
      {done ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
      {done ? "Copied" : children}
    </button>
  );
}

export function PrintButton({ children = "Download PDF", variant = "s" }: { children?: ReactNode; variant?: "p" | "s" }) {
  return (
    <button type="button" className={`btn ${variant === "p" ? "bp" : "bs"} no-print`} onClick={() => window.print()}>
      <Printer size={16} aria-hidden />{children}
    </button>
  );
}

/** A select that submits its form when changed (filters). */
export function AutoSubmitSelect({ name, value, options, label, className }: { name: string; value: string; options: Array<[string, string]>; label: string; className?: string }) {
  return (
    <label className={className}>
      <span className="sr-only">{label}</span>
      <select name={name} defaultValue={value} className="inp pr-8" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

/** A confirm() guard for dangerous one-click buttons inside server-action forms. */
export function ConfirmSubmit({ children, message, variant = "d", small = true, name, value }: { children: ReactNode; message: string; variant?: "d" | "danger" | "s"; small?: boolean; name?: string; value?: string }) {
  const s = useFormStatus();
  const v = { d: "bd", danger: "bdanger", s: "bs" }[variant];
  return (
    <button type="submit" name={name} value={value} disabled={s.pending} className={`btn ${v} ${small ? "sm" : ""}`} onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}>
      {s.pending ? "Working…" : children}
    </button>
  );
}
