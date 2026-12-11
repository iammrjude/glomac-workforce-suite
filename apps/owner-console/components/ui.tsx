import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { initials } from "@workforce/ui";

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/* ───────── Page header ───────── */

export function PageHead({ title, sub, crumbs, actions, eyebrow }: { title: ReactNode; sub?: ReactNode; crumbs?: Array<{ label: string; href?: string }>; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {crumbs?.length ? (
          <nav aria-label="Breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-1 text-[13px] text-muted">
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1">
                {c.href ? <Link href={c.href} className="text-muted no-underline hover:text-navy">{c.label}</Link> : <span>{c.label}</span>}
                {i < crumbs.length - 1 ? <ChevronRight size={13} aria-hidden /> : null}
              </span>
            ))}
          </nav>
        ) : null}
        {eyebrow ? <div className="mb-1.5">{eyebrow}</div> : null}
        <h1>{title}</h1>
        {sub ? <p className="mt-1 text-sm text-muted">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2.5">{actions}</div> : null}
    </div>
  );
}

/* ───────── Buttons ───────── */

type Variant = "p" | "n" | "s" | "d" | "g" | "danger" | "link";
const VAR: Record<Variant, string> = { p: "btn bp", n: "btn bn", s: "btn bs", d: "btn bd", g: "btn bg", danger: "btn bdanger", link: "blink" };

export function Btn({ variant = "s", icon: I, small, className, children, ...rest }: { variant?: Variant; icon?: LucideIcon; small?: boolean } & ComponentProps<"button">) {
  return (
    <button type="button" className={cn(VAR[variant], small && "sm", className)} {...rest}>
      {I ? <I size={small ? 14 : 16} aria-hidden /> : null}
      {children}
    </button>
  );
}

export function LinkBtn({ variant = "s", icon: I, small, className, children, href, ...rest }: { variant?: Variant; icon?: LucideIcon; small?: boolean; href: string } & Omit<ComponentProps<typeof Link>, "href">) {
  return (
    <Link href={href} className={cn(VAR[variant], small && "sm", className)} {...rest}>
      {I ? <I size={small ? 14 : 16} aria-hidden /> : null}
      {children}
    </Link>
  );
}

/* ───────── Badges, avatars, people ───────── */

export function Badge({ tone = "gray", children, className }: { tone?: string; children: ReactNode; className?: string }) {
  return <span className={cn("bdg", `b-${tone}`, className)}>{children}</span>;
}

/** Soft background with darker letters, as in the design's avatars. */
const AV: Array<[string, string]> = [["#e3f2ef", "#17635b"], ["#fbe7e1", "#a23f22"], ["#efe9f6", "#5b3f86"], ["#e6eaf2", "#23365e"], ["#fbf1d6", "#7a5a0b"], ["#e5f3e8", "#2d6a3e"], ["#e4eef7", "#24527a"], ["#f3eee6", "#6b5430"]];
export function avatarTone(name: string): [string, string] {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AV[h % AV.length]!;
}

export function Avatar({ name, size = 34, className }: { name: string; size?: number; className?: string }) {
  const [bg, fg] = avatarTone(name);
  return (
    <span aria-hidden className={cn("av", className)} style={{ width: size, height: size, background: bg, color: fg, fontSize: size < 30 ? 11 : size > 44 ? 16 : 12.5 }}>
      {initials(name)}
    </span>
  );
}

export function Who({ name, sub, href, size = 34 }: { name: string; sub?: ReactNode; href?: string; size?: number }) {
  const body = (
    <span className="who">
      <Avatar name={name} size={size} />
      <span className="min-w-0">
        <b className="truncate">{name}</b>
        {sub ? <span className="block truncate">{sub}</span> : null}
      </span>
    </span>
  );
  return href ? <Link href={href} className="text-inherit no-underline hover:[&_b]:text-teal">{body}</Link> : body;
}

/* ───────── Cards and KPIs ───────── */

export function Card({ title, sub, action, children, className, id, pad = true }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string; id?: string; pad?: boolean }) {
  return (
    <section id={id} className={cn("card min-w-0", !pad && "p-0! overflow-hidden", className)}>
      {title || action ? (
        <div className={cn("ch", !pad && "px-5 pt-5")}>
          <div className="min-w-0">
            {title ? <h2>{title}</h2> : null}
            {sub ? <p className="mt-0.5 text-[13px] text-muted">{sub}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

const KIC: Record<string, string> = {
  teal: "bg-teal-50 text-teal", navy: "bg-navy-50 text-navy-700", gold: "bg-gold-50 text-gold-800", coral: "bg-coral-50 text-coral",
  green: "bg-green-50 text-green-700", plum: "bg-[#efe9f6] text-[#5b3f86]", sky: "bg-[#e4eef7] text-[#24527a]",
};
export function Kpi({ label, value, sub, icon: I, tone = "teal", href }: { label: ReactNode; value: ReactNode; sub?: ReactNode; icon?: LucideIcon; tone?: string; href?: string }) {
  const body = (
    <div className="card kpi h-full">
      <div className="l">{I ? <span className={cn("kic", KIC[tone])}><I size={17} aria-hidden /></span> : null}{label}</div>
      <div className="v">{value}</div>
      {sub ? <div className="d">{sub}</div> : null}
    </div>
  );
  return href ? <Link href={href} className="block text-inherit no-underline">{body}</Link> : body;
}

export function KpiGrid({ children, cols = 4 }: { children: ReactNode; cols?: 2 | 3 | 4 | 5 }) {
  const c = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "grid-cols-2 lg:grid-cols-4", 5: "grid-cols-2 lg:grid-cols-5" }[cols];
  return <div className={cn("grid gap-3 sm:gap-4", c)}>{children}</div>;
}

export function IconTile({ icon: I, tone = "teal", size = 34 }: { icon: LucideIcon; tone?: string; size?: number }) {
  return <span className={cn("kic", KIC[tone])} style={{ width: size, height: size }}><I size={Math.round(size / 2)} aria-hidden /></span>;
}

/* ───────── Tables (cards on phones) ───────── */

export type Col = { label: string; className?: string; num?: boolean; hide?: "md" | "lg" };
export type TRow = { key: string; cells: ReactNode[]; href?: string; phone?: { title: ReactNode; sub?: ReactNode; right?: ReactNode; meta?: ReactNode; lead?: ReactNode; kv?: Array<[string, ReactNode]> } };

/**
 * A data table. On phones each row becomes a card: a title line, then label / value lines
 * (as in the console's phone designs).
 */
export function Table({ cols, rows, empty, caption, footer }: { cols: Col[]; rows: TRow[]; empty?: ReactNode; caption?: string; footer?: ReactNode }) {
  if (!rows.length) return <div className="card text-center text-muted">{empty ?? "Nothing here yet."}</div>;
  const hide = (h?: "md" | "lg") => (h === "lg" ? "hidden lg:table-cell" : h === "md" ? "hidden md:table-cell" : "");
  return (
    <>
      <div className={cn("tw", rows.some((r) => r.phone) && "hidden md:block")}>
        <table className="t">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead><tr>{cols.map((c, i) => <th key={i} scope="col" className={cn(c.num && "num", hide(c.hide), c.className)}>{c.label}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                {r.cells.map((cell, i) => (
                  <td key={i} className={cn(cols[i]?.num && "num", hide(cols[i]?.hide), cols[i]?.className)}>
                    {i === r.cells.length - 1 && r.href && cell === null ? (
                      <Link href={r.href} aria-label="Open" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface"><ChevronRight size={18} aria-hidden /></Link>
                    ) : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {footer}
      </div>
      {rows.some((r) => r.phone) ? (
        <ul className="tphone overflow-hidden rounded-[14px] border border-line bg-white md:hidden">
          {rows.map((r) => {
            const p = r.phone;
            if (!p) return null;
            const inner = p.kv ? (
              <div className="px-4 py-4">
                <div className="flex items-center gap-3">
                  {p.lead}
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-ink">{p.title}</div>
                    {p.sub ? <div className="text-[12.5px] text-muted">{p.sub}</div> : null}
                  </div>
                  {p.right}
                  {r.href ? <ChevronRight size={16} className="shrink-0 text-[#9aa3b2]" aria-hidden /> : null}
                </div>
                <dl className="mt-2.5 flex flex-col gap-1.5 text-[13px]">
                  {p.kv.map(([k, v]) => <div key={k} className="flex items-center justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="m-0 text-right font-medium text-ink">{v}</dd></div>)}
                </dl>
                {p.meta ? <div className="mt-3">{p.meta}</div> : null}
              </div>
            ) : (
              <div className="flex items-center gap-3 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-ink">{p.title}</div>
                  {p.sub ? <div className="text-[12.5px] text-muted">{p.sub}</div> : null}
                  {p.meta ? <div className="mt-1.5 text-[12.5px] text-muted">{p.meta}</div> : null}
                </div>
                {p.right}
                {r.href ? <ChevronRight size={16} className="shrink-0 text-[#9aa3b2]" aria-hidden /> : null}
              </div>
            );
            return <li key={r.key} className="border-b border-[#eef0f3] last:border-b-0">{r.href ? <Link href={r.href} className="block text-inherit no-underline">{inner}</Link> : inner}</li>;
          })}
        </ul>
      ) : null}
    </>
  );
}

/* ───────── Navigation bits ───────── */

export function Tabs({ items, label = "Sections" }: { items: Array<{ label: string; href: string; on?: boolean; count?: number }>; label?: string }) {
  return (
    <nav aria-label={label} className="tabs">
      {items.map((t) => (
        <Link key={t.href} href={t.href} className={t.on ? "on" : ""} aria-current={t.on ? "page" : undefined}>
          {t.label}{t.count !== undefined ? <span className="ml-1.5 text-muted">{t.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

export function Chips({ items, label = "Filter" }: { items: Array<{ label: string; href: string; on?: boolean; n?: number }>; label?: string }) {
  return (
    <nav aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
      {items.map((c) => (
        <Link key={c.href} href={c.href} className={cn("chip", c.on && "on")} aria-current={c.on ? "true" : undefined}>
          {c.label}{c.n !== undefined ? <span className="n">{c.n}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

/* ───────── Small pieces ───────── */

export function Bar({ value, tone, className, label }: { value: number; tone?: string; className?: string; label?: string }) {
  const color = tone === "gold" ? "#e9b949" : tone === "coral" ? "#c2502f" : tone === "navy" ? "#3d5a80" : tone === "teal-dark" ? "#1f7a70" : undefined;
  return (
    <div className={cn("bar", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <i style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

export function KV({ items, cols = 2, className }: { items: Array<[ReactNode, ReactNode]>; cols?: 1 | 2 | 3; className?: string }) {
  return (
    <dl className={cn("kv", cols === 1 && "grid-cols-1!", cols === 3 && "md:grid-cols-3!", className)}>
      {items.map(([k, v], i) => <div key={i} className="min-w-0"><dt>{k}</dt><dd>{v || "—"}</dd></div>)}
    </dl>
  );
}

export function Note({ tone = "gold", icon: I, children, className }: { tone?: "gold" | "teal" | "coral" | "navy"; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <div className={cn("note", tone !== "gold" && tone, className)} role={tone === "coral" ? "alert" : undefined}>
      {I ? <I size={16} className="mt-px shrink-0" aria-hidden /> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Empty({ icon: I, title, text, action, className }: { icon?: LucideIcon; title: string; text?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("card flex flex-col items-center gap-3 px-6 py-12 text-center", className)}>
      {I ? <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal"><I size={26} aria-hidden /></span> : null}
      <h2>{title}</h2>
      {text ? <p className="max-w-md text-muted">{text}</p> : null}
      {action ? <div className="mt-2 flex flex-wrap justify-center gap-2.5">{action}</div> : null}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="flex items-center justify-between gap-3"><h2>{children}</h2>{action}</div>;
}

export function Dot({ tone = "teal" }: { tone?: string }) {
  const c = { teal: "#2a9d8f", gold: "#e9b949", coral: "#c2502f", navy: "#3d5a80", gray: "#9aa3b2" }[tone] ?? tone;
  return <span aria-hidden className="inline-block size-2 shrink-0 rounded-full" style={{ background: c }} />;
}

/** Two-column layout: main content and a side column (stacks on small screens). */
export function Split({ children, side = 340, className }: { children: ReactNode; side?: number; className?: string }) {
  return <div className={cn("grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_var(--side)]", className)} style={{ ["--side" as string]: `${side}px` }}>{children}</div>;
}
