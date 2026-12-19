// packages/ui/src/client-components.tsx
"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "./format.ts";

const V = {
  primary: "bg-teal text-white hover:bg-teal-600",
  secondary: "border border-line bg-white text-navy hover:bg-surface",
  danger: "bg-coral text-white hover:opacity-90",
  dark: "bg-navy text-white hover:bg-navy-700",
};

/** Submit button that shows a busy state while the server action runs. */
export function SubmitButton({ children, variant = "primary", size = "md", className, name, value, pendingText = "Saving…", formAction }: {
  children: ReactNode; variant?: keyof typeof V; size?: "sm" | "md" | "lg"; className?: string; name?: string; value?: string; pendingText?: string;
  formAction?: (formData: FormData) => void | Promise<void>;
}) {
  const { pending } = useFormStatus();
  const s = { sm: "h-9 px-3 text-sm", md: "h-11 px-4 text-[15px]", lg: "h-12 px-5 text-base" }[size];
  return (
    <button type="submit" name={name} value={value} formAction={formAction} disabled={pending} aria-busy={pending} className={cn("inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-60", V[variant], s, className)}>
      {pending ? pendingText : children}
    </button>
  );
}

/** Small dismissable message (used for "Saved" / error notices after an action). */
export function FlashMessage({ text, tone = "teal" }: { text: string; tone?: "teal" | "coral" }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div role={tone === "coral" ? "alert" : "status"} className={cn("flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-[14px]", tone === "coral" ? "bg-coral-50 text-coral" : "bg-teal-50 text-teal-600")}>
      <span>{text}</span>
      <button type="button" onClick={() => setOpen(false)} className="font-semibold" aria-label="Dismiss message">×</button>
    </div>
  );
}

export function PrintButton({ children = "Print or save as PDF" }: { children?: ReactNode }) {
  return (
    <button type="button" onClick={() => window.print()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 font-semibold text-navy hover:bg-surface print:hidden">
      {children}
    </button>
  );
}

export function CopyButton({ text, children = "Copy link" }: { text: string; children?: ReactNode }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* clipboard not allowed */ }
      }}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 font-semibold text-navy hover:bg-surface"
    >
      {done ? "Copied" : children}
    </button>
  );
}

/**
 * A password box with an eye button to show or hide what was typed. Takes the same props as an <input>
 * (id, name, autoComplete, required and so on). Used on every sign-in and password form.
 */
export function PasswordInput({ className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={shown ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} className={cn(className, "pr-11")} />
      <button
        type="button" onClick={() => setShown((s) => !s)} aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown} title={shown ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-[10px] text-[#6b7587] hover:text-navy focus-visible:outline-2 focus-visible:outline-teal"
      >
        {shown ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
      </button>
    </div>
  );
}
