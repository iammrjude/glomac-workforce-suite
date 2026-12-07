import type { ReactNode } from "react";
import { cn } from "./ui";

const input = "h-11 w-full rounded-[10px] border border-[#d5dae1] bg-white px-3 text-[15px] text-ink outline-none transition placeholder:text-[#8a93a3] focus:border-teal focus:ring-2 focus:ring-teal/20";

type Base = { label: ReactNode; name: string; hint?: ReactNode; required?: boolean; className?: string };

export function Field({ label, name, hint, required, className, type = "text", ...rest }: Base & { type?: string; placeholder?: string; defaultValue?: string | number; autoComplete?: string; min?: number; max?: number; pattern?: string; inputMode?: "text" | "email" | "tel" | "numeric" }) {
  const id = `f-${name}`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">{label}{required ? <span aria-hidden> *</span> : null}</label>
      <input id={id} name={name} type={type} required={required} className={input} aria-describedby={hint ? `${id}-hint` : undefined} {...rest} />
      {hint ? <p id={`${id}-hint`} className="text-[12.5px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function Select({ label, name, hint, required, className, options, defaultValue }: Base & { options: Array<string | [string, string]>; defaultValue?: string }) {
  const id = `f-${name}`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">{label}{required ? <span aria-hidden> *</span> : null}</label>
      <select id={id} name={name} required={required} defaultValue={defaultValue} className={input}>
        {options.map((o) => {
          const [v, l] = Array.isArray(o) ? o : [o, o];
          return <option key={v} value={v}>{l}</option>;
        })}
      </select>
      {hint ? <p className="text-[12.5px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function TextArea({ label, name, hint, required, className, placeholder, rows = 4 }: Base & { placeholder?: string; rows?: number }) {
  const id = `f-${name}`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">{label}{required ? <span aria-hidden> *</span> : null}</label>
      <textarea id={id} name={name} required={required} rows={rows} placeholder={placeholder} className={cn(input, "h-auto py-2.5 leading-relaxed")} />
      {hint ? <p className="text-[12.5px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function FileField({ label, name, hint, required, accept }: Base & { accept: string }) {
  const id = `f-${name}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">{label}{required ? <span aria-hidden> *</span> : null}</label>
      <input id={id} name={name} type="file" accept={accept} required={required} className="block w-full cursor-pointer rounded-[10px] border border-dashed border-[#c5ccd6] bg-surface p-3 text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold file:text-teal" />
      {hint ? <p className="text-[12.5px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function CheckBox({ name, children, required }: { name: string; children: ReactNode; required?: boolean }) {
  return (
    <label className="flex items-start gap-2.5 text-sm text-ink">
      <input type="checkbox" name={name} required={required} className="mt-0.5 size-[18px] shrink-0 accent-teal" />
      <span>{children}</span>
    </label>
  );
}
