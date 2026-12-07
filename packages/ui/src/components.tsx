import Link from "next/link";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { avatarColour, cn, initials } from "./format.ts";

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number | string; strokeWidth?: number | string }>;

/* ───────── Basics ───────── */

export function Avatar({ name, size = 36, className }: { name: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-semibold text-white", className)}
      style={{ width: size, height: size, background: avatarColour(name), fontSize: Math.max(11, size * 0.36) }}
    >
      {initials(name)}
    </span>
  );
}

export function Who({ name, sub, size = 36, href }: { name: string; sub?: ReactNode; size?: number; href?: string }) {
  const inner = (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={name} size={size} />
      <span className="min-w-0">
        <span className="block truncate font-semibold text-ink">{name}</span>
        {sub ? <span className="block truncate text-[13px] text-muted">{sub}</span> : null}
      </span>
    </span>
  );
  return href ? <Link href={href} className="min-w-0 rounded-lg hover:opacity-90">{inner}</Link> : inner;
}

export type Tone = "teal" | "gold" | "coral" | "navy" | "gray" | "green";
const TONES: Record<Tone, string> = {
  teal: "bg-teal-50 text-teal-600",
  gold: "bg-gold-50 text-gold-800",
  coral: "bg-coral-50 text-coral",
  navy: "bg-navy-50 text-navy-700",
  gray: "bg-surface text-muted",
  green: "bg-green-50 text-green-700",
};

export function Badge({ children, tone = "gray", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", TONES[tone], className)}>{children}</span>;
}

type ButtonProps = {
  children: ReactNode;
  href?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "dark";
  size?: "sm" | "md" | "lg";
  icon?: Icon;
  className?: string;
  type?: "button" | "submit";
  name?: string;
  value?: string;
  disabled?: boolean;
  formAction?: (formData: FormData) => void | Promise<void>;
  target?: string;
};
const VARIANTS = {
  primary: "bg-teal text-white hover:bg-teal-600",
  secondary: "border border-line bg-white text-navy hover:bg-surface",
  ghost: "text-navy hover:bg-surface",
  danger: "bg-coral text-white hover:opacity-90",
  dark: "bg-navy text-white hover:bg-navy-700",
};
const SIZES = { sm: "h-9 px-3 text-sm gap-1.5", md: "h-11 px-4 text-[15px] gap-2", lg: "h-12 px-5 text-base gap-2" };

export function Button({ children, href, variant = "primary", size = "md", icon: I, className, target, ...rest }: ButtonProps) {
  const cls = cn("inline-flex shrink-0 items-center justify-center rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-60", VARIANTS[variant], SIZES[size], className);
  const content = (
    <>
      {I ? <I size={size === "sm" ? 15 : 17} aria-hidden /> : null}
      {children}
    </>
  );
  if (href) {
    const external = /^https?:/.test(href);
    return external ? (
      <a href={href} className={cls} target={target ?? "_blank"} rel="noopener noreferrer">{content}</a>
    ) : (
      <Link href={href} className={cls}>{content}</Link>
    );
  }
  return <button className={cls} type={rest.type ?? "button"} {...rest}>{content}</button>;
}

/* ───────── Layout blocks ───────── */

export function PageHeader({ title, subtitle, actions, crumbs }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; crumbs?: Array<{ label: string; href?: string }> }) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {crumbs?.length ? (
          <nav aria-label="Breadcrumb" className="mb-1 flex flex-wrap items-center gap-1 text-sm text-muted">
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 ? <span aria-hidden>/</span> : null}
                {c.href ? <Link className="font-medium text-teal hover:underline" href={c.href}>{c.label}</Link> : <span>{c.label}</span>}
              </span>
            ))}
          </nav>
        ) : null}
        <h1 className="text-2xl font-extrabold md:text-[28px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-[15px] text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div> : null}
    </header>
  );
}

export function Card({ title, subtitle, action, children, className, padded = true, id }: { title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string; padded?: boolean; id?: string }) {
  return (
    <section id={id} className={cn("min-w-0 rounded-2xl border border-line bg-white", padded && "p-4 md:p-5", className)}>
      {title || action ? (
        <div className={cn("mb-3 flex flex-wrap items-start justify-between gap-2", !padded && "px-4 pt-4 md:px-5")}>
          <div>
            {title ? <h2 className="text-[17px] font-bold">{title}</h2> : null}
            {subtitle ? <p className="text-sm text-muted">{subtitle}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Grid({ children, cols = 3, className }: { children: ReactNode; cols?: 2 | 3 | 4 | 5 | 6; className?: string }) {
  const c = { 2: "md:grid-cols-2", 3: "md:grid-cols-2 lg:grid-cols-3", 4: "grid-cols-2 lg:grid-cols-4", 5: "grid-cols-2 md:grid-cols-3 lg:grid-cols-5", 6: "grid-cols-2 md:grid-cols-3 xl:grid-cols-6" }[cols];
  return <div className={cn("grid gap-4", c, className)}>{children}</div>;
}

export function Split({ children, side = "right", className }: { children: ReactNode; side?: "left" | "right"; className?: string }) {
  return <div className={cn("grid items-start gap-4", side === "right" ? "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" : "lg:grid-cols-[320px_minmax(0,1fr)]", className)}>{children}</div>;
}

export function Kpi({ label, value, sub, icon: I, tone = "teal", href }: { label: string; value: ReactNode; sub?: ReactNode; icon?: Icon; tone?: Tone; href?: string }) {
  const body = (
    <div className="flex h-full flex-col gap-2 rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-muted">{label}</span>
        {I ? <span className={cn("grid size-9 place-items-center rounded-xl", TONES[tone])}><I size={18} aria-hidden /></span> : null}
      </div>
      <div className="font-display text-2xl font-extrabold text-navy md:text-[26px]">{value}</div>
      {sub ? <div className="text-[13px] text-muted">{sub}</div> : null}
    </div>
  );
  return href ? <Link href={href} className="block rounded-2xl transition hover:-translate-y-0.5">{body}</Link> : body;
}

export function Tabs({ items, label = "Sections" }: { items: Array<{ label: string; href: string; active?: boolean; count?: number }>; label?: string }) {
  return (
    <nav aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto border-b border-line px-1">
      {items.map((t) => (
        <Link
          key={t.href + t.label}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={cn("whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold", t.active ? "border-teal text-teal" : "border-transparent text-muted hover:text-navy")}
        >
          {t.label}
          {t.count != null ? <span className="ml-1.5 rounded-full bg-surface px-1.5 text-xs text-muted">{t.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

export function Chips({ items }: { items: Array<{ label: string; href: string; active?: boolean }> }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((c) => (
        <Link key={c.href + c.label} href={c.href} className={cn("rounded-full border px-3 py-1.5 text-sm font-semibold", c.active ? "border-teal bg-teal-50 text-teal-600" : "border-line bg-white text-muted hover:text-navy")}>
          {c.label}
        </Link>
      ))}
    </div>
  );
}

/* ───────── Data display ───────── */

export type Column = { label: string; className?: string; align?: "left" | "right" };
export type Row = { key: string; cells: ReactNode[]; href?: string };

/** Table on tablet/desktop, stacked cards on phones. */
export function DataTable({ columns, rows, title, action, empty = "Nothing here yet." }: { columns: Column[]; rows: Row[]; title?: ReactNode; action?: ReactNode; empty?: ReactNode }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white">
      {title || action ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 md:px-5">
          {title ? <h2 className="text-[17px] font-bold">{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-muted">{empty}</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-[14px]">
              <thead>
                <tr className="bg-surface/60">
                  {columns.map((c, i) => (
                    <th key={i} scope="col" className={cn("whitespace-nowrap px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted", c.align === "right" && "text-right", c.className)}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-t border-line align-middle hover:bg-surface/40">
                    {r.cells.map((cell, i) => (
                      <td key={i} className={cn("px-4 py-3", columns[i]?.align === "right" && "text-right tabular-nums", columns[i]?.className)}>
                        {i === 0 && r.href ? <Link href={r.href} className="block hover:underline">{cell}</Link> : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-line md:hidden">
            {rows.map((r) => (
              <li key={r.key} className="px-4 py-3.5">
                <div className="mb-2">{r.href ? <Link href={r.href}>{r.cells[0]}</Link> : r.cells[0]}</div>
                <dl className="grid gap-1.5">
                  {r.cells.slice(1).map((cell, i) =>
                    cell == null || cell === "" ? null : (
                      <div key={i} className="flex items-center justify-between gap-3 text-sm">
                        {columns[i + 1]?.label ? <dt className="shrink-0 text-muted">{columns[i + 1]?.label}</dt> : <dt className="sr-only">Action</dt>}
                        <dd className="min-w-0 text-right">{cell}</dd>
                      </div>
                    ),
                  )}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export function KeyValue({ items, className }: { items: Array<[ReactNode, ReactNode]>; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-3 sm:grid-cols-2", className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="min-w-0">
          <dt className="text-[13px] text-muted">{k}</dt>
          <dd className="mt-0.5 break-words font-medium text-ink">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function List({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn("divide-y divide-line", className)}>{children}</ul>;
}
export function ListItem({ children, href, className }: { children: ReactNode; href?: string; className?: string }) {
  const cls = cn("flex items-center gap-3 py-3 first:pt-0 last:pb-0", className);
  return <li>{href ? <Link href={href} className={cn(cls, "hover:opacity-80")}>{children}</Link> : <div className={cls}>{children}</div>}</li>;
}

export function Progress({ value, tone = "teal", label }: { value: number; tone?: "teal" | "gold" | "coral" | "navy"; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const bg = { teal: "bg-teal", gold: "bg-gold", coral: "bg-coral", navy: "bg-navy" }[tone];
  return (
    <div role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2 w-full overflow-hidden rounded-full bg-line">
      <div className={cn("h-full rounded-full", bg)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function Steps({ labels, current }: { labels: string[]; current: number }) {
  return (
    <ol className="flex gap-2 overflow-x-auto pb-1">
      {labels.map((s, i) => (
        <li key={s} className="min-w-[88px] flex-1">
          <div className={cn("h-1.5 rounded-full", i <= current ? "bg-teal" : "bg-line")} />
          <div className={cn("mt-2 text-[13px]", i === current ? "font-bold text-navy" : i < current ? "font-medium text-navy" : "text-muted")}>
            {s}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Stars({ value, max = 5 }: { value: number; max?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" width="14" height="14" aria-hidden fill={i < Math.round(value) ? "#E9B949" : "#D5DAE1"}>
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6L2.5 9.4l6.6-.8z" />
        </svg>
      ))}
    </span>
  );
}

export function Note({ children, tone = "teal", icon: I }: { children: ReactNode; tone?: Tone; icon?: Icon }) {
  return (
    <div role={tone === "coral" ? "alert" : "status"} className={cn("flex items-start gap-3 rounded-xl px-4 py-3 text-[14px]", TONES[tone])}>
      {I ? <I size={18} className="mt-0.5 shrink-0" aria-hidden /> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function EmptyState({ icon: I, title, text, action }: { icon?: Icon; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-white px-6 py-14 text-center">
      {I ? <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal"><I size={26} aria-hidden /></span> : null}
      <h2 className="text-lg font-bold">{title}</h2>
      {text ? <p className="max-w-md text-muted">{text}</p> : null}
      {action}
    </div>
  );
}

export function HBar({ items, max, suffix = "" }: { items: Array<[string, number]>; max?: number; suffix?: string }) {
  const m = max ?? Math.max(1, ...items.map(([, v]) => v));
  return (
    <ul className="grid gap-2.5">
      {items.map(([label, v]) => (
        <li key={label} className="grid grid-cols-[minmax(0,1fr)_48px] items-center gap-x-3 gap-y-1 sm:grid-cols-[180px_minmax(0,1fr)_48px]">
          <span className="truncate text-sm">{label}</span>
          <span className="order-3 col-span-2 h-3 rounded bg-line sm:order-none sm:col-span-1">
            <span className="block h-full rounded bg-teal" style={{ width: `${(v / m) * 100}%` }} />
          </span>
          <b className="text-right text-sm tabular-nums">{v}{suffix}</b>
        </li>
      ))}
    </ul>
  );
}

/* ───────── Forms ───────── */

type FieldProps = {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string | number | null;
  placeholder?: string;
  hint?: string;
  required?: boolean;
  options?: Array<string | [string, string]>;
  rows?: number;
  className?: string;
  autoComplete?: string;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  readOnly?: boolean;
};
export function Field({ label, name, type = "text", defaultValue, placeholder, hint, required, options, rows, className, ...rest }: FieldProps) {
  const id = `f-${name}`;
  const dv = defaultValue ?? undefined;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
        {required ? <span className="text-coral"> *</span> : null}
      </label>
      {options ? (
        <select id={id} name={name} defaultValue={dv as string | undefined} required={required} className="field-input" aria-describedby={hint ? `${id}-h` : undefined}>
          {options.map((o) => {
            const [v, l] = Array.isArray(o) ? o : [o, o];
            return <option key={v} value={v}>{l}</option>;
          })}
        </select>
      ) : rows ? (
        <textarea id={id} name={name} rows={rows} defaultValue={dv} placeholder={placeholder} required={required} className="field-input" aria-describedby={hint ? `${id}-h` : undefined} readOnly={rest.readOnly} />
      ) : (
        <input id={id} name={name} type={type} defaultValue={dv} placeholder={placeholder} required={required} className="field-input" aria-describedby={hint ? `${id}-h` : undefined} {...rest} />
      )}
      {hint ? <p id={`${id}-h`} className="text-[13px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function Check({ name, label, defaultChecked, value = "on", hint }: { name: string; label: ReactNode; defaultChecked?: boolean; value?: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="mt-0.5 size-5 shrink-0 accent-teal" />
      <span>
        <span className="text-[15px]">{label}</span>
        {hint ? <span className="block text-[13px] text-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

export function FormGrid({ children, cols = 2 }: { children: ReactNode; cols?: 1 | 2 | 3 }) {
  return <div className={cn("grid gap-4", cols === 2 && "sm:grid-cols-2", cols === 3 && "sm:grid-cols-2 lg:grid-cols-3")}>{children}</div>;
}

export function Logo({ initials: text, bg = "var(--color-brand-highlight)", fg = "var(--color-brand)", size = 40 }: { initials: string; bg?: string; fg?: string; size?: number }) {
  return (
    <span aria-hidden className="inline-grid shrink-0 place-items-center rounded-xl font-display font-extrabold" style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.36 }}>
      {text}
    </span>
  );
}
