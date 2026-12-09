import type { ComponentProps, ReactNode } from "react";
import { cn } from "./ui";

type Base = { label: ReactNode; name: string; hint?: ReactNode; error?: string; className?: string; required?: boolean };

export function Input({ label, name, hint, error, className, required, id, ...rest }: Base & Omit<ComponentProps<"input">, "name">) {
  const fid = id ?? `f-${name}`;
  return (
    <div className={cn("field", className)}>
      <label htmlFor={fid}>{label}{required ? <span className="text-coral"> *</span> : null}</label>
      <input id={fid} name={name} required={required} aria-invalid={error ? true : undefined} aria-describedby={hint || error ? `${fid}-h` : undefined} className="inp" {...rest} />
      {error ? <span id={`${fid}-h`} className="err">{error}</span> : hint ? <span id={`${fid}-h`} className="hint">{hint}</span> : null}
    </div>
  );
}

export function Select({ label, name, hint, error, className, required, options, id, ...rest }: Base & { options: Array<string | [string, string]> } & Omit<ComponentProps<"select">, "name">) {
  const fid = id ?? `f-${name}`;
  return (
    <div className={cn("field", className)}>
      <label htmlFor={fid}>{label}{required ? <span className="text-coral"> *</span> : null}</label>
      <select id={fid} name={name} required={required} aria-invalid={error ? true : undefined} className="inp pr-8" {...rest}>
        {options.map((o) => {
          const [v, l] = Array.isArray(o) ? o : [o, o];
          return <option key={v} value={v}>{l}</option>;
        })}
      </select>
      {error ? <span className="err">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function TextArea({ label, name, hint, error, className, required, id, rows = 4, ...rest }: Base & Omit<ComponentProps<"textarea">, "name">) {
  const fid = id ?? `f-${name}`;
  return (
    <div className={cn("field", className)}>
      <label htmlFor={fid}>{label}{required ? <span className="text-coral"> *</span> : null}</label>
      <textarea id={fid} name={name} rows={rows} required={required} aria-invalid={error ? true : undefined} className="inp" {...rest} />
      {error ? <span className="err">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Check({ label, name, hint, value = "on", defaultChecked, className, disabled }: { label: ReactNode; name: string; hint?: ReactNode; value?: string; defaultChecked?: boolean; className?: string; disabled?: boolean }) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-2.5 text-sm", disabled && "opacity-60", className)}>
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} disabled={disabled} className="mt-0.5 size-4 shrink-0 accent-teal" />
      <span>{label}{hint ? <span className="block text-[12.5px] text-muted">{hint}</span> : null}</span>
    </label>
  );
}

export function Radio({ name, options, defaultValue, className }: { name: string; options: Array<{ value: string; label: ReactNode; hint?: ReactNode }>; defaultValue?: string; className?: string }) {
  return (
    <div className={cn("grid gap-2.5", className)}>
      {options.map((o) => (
        <label key={o.value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#d5dae1] bg-white p-3.5 has-checked:border-teal has-checked:bg-teal-50">
          <input type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} className="mt-0.5 size-4 accent-teal" />
          <span className="text-sm"><b className="block font-semibold text-ink">{o.label}</b>{o.hint ? <span className="text-[12.5px] text-muted">{o.hint}</span> : null}</span>
        </label>
      ))}
    </div>
  );
}

export function FormGrid({ children, cols = 2, className }: { children: ReactNode; cols?: 1 | 2 | 3; className?: string }) {
  const c = cols === 1 ? "" : cols === 3 ? "md:grid-cols-3" : "md:grid-cols-2";
  return <div className={cn("grid gap-4", c, className)}>{children}</div>;
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-3.5 border-0 p-0">
      <legend className="sec-title mb-3">{title}</legend>
      {children}
    </fieldset>
  );
}
