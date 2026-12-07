import Link from "next/link";
import { Check, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/** Centred page width used by every section. */
export function Wrap({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-5 sm:px-8", className)}>{children}</div>;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("text-[13px] font-bold uppercase tracking-[.1em] text-teal", className)}>{children}</span>;
}

export function H2({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return <h2 id={id} className={cn("font-display text-[28px] font-extrabold leading-[1.15] tracking-[-.02em] text-navy sm:text-[36px]", className)}>{children}</h2>;
}

/** The grey band at the top of most pages. */
export function PageHero({ eyebrow, title, lead, center = false, children }: { eyebrow?: string; title: ReactNode; lead?: ReactNode; center?: boolean; children?: ReactNode }) {
  return (
    <section className="bg-surface py-12 sm:py-16 lg:py-[72px]">
      <Wrap className={cn("flex flex-col gap-4", center && "items-center text-center")}>
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h1 className="max-w-[820px] font-display text-[34px] font-extrabold leading-[1.1] tracking-[-.025em] text-navy sm:text-[44px] lg:text-[54px] lg:leading-[1.08]">{title}</h1>
        {lead ? <p className="max-w-[640px] text-base leading-relaxed text-[#3a4456] sm:text-lg">{lead}</p> : null}
        {children}
      </Wrap>
    </section>
  );
}

const BTN = {
  primary: "bg-teal text-white hover:bg-teal-600",
  secondary: "border border-[#d5dae1] bg-white text-ink hover:border-navy",
  navy: "bg-navy text-white hover:bg-navy-700",
  gold: "bg-gold text-navy hover:brightness-95",
} as const;
const SIZE = { md: "h-11 px-[18px] text-[15px]", lg: "h-[52px] px-6 text-base" } as const;

export function buttonClass(variant: keyof typeof BTN = "primary", size: keyof typeof SIZE = "md", className?: string) {
  return cn("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-semibold transition disabled:opacity-60", BTN[variant], SIZE[size], className);
}

export function ButtonLink({ href, variant = "primary", size = "md", className, children, ...rest }: { href: string; variant?: keyof typeof BTN; size?: keyof typeof SIZE } & Omit<ComponentProps<typeof Link>, "href">) {
  return <Link href={href} className={buttonClass(variant, size, className)} {...rest}>{children}</Link>;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-[14px] border border-line bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,.04)]", className)}>{children}</div>;
}

export function IconTile({ Icon, tone = "bg-teal-50 text-teal", size = 48 }: { Icon: LucideIcon; tone?: string; size?: number }) {
  return <span className={cn("grid shrink-0 place-items-center rounded-xl", tone)} style={{ width: size, height: size }}><Icon size={Math.round(size * 0.46)} aria-hidden /></span>;
}

export function CheckList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {items.map((t) => (
        <li key={t} className="flex items-start gap-2.5 text-base">
          <Check size={20} className="mt-0.5 shrink-0 text-teal" aria-hidden />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function Badge({ children, tone = "navy" }: { children: ReactNode; tone?: "navy" | "teal" | "gold" | "plum" | "coral" | "gray" }) {
  const t = { navy: "bg-navy-50 text-navy-700", teal: "bg-teal-50 text-teal-600", gold: "bg-gold-50 text-gold-800", plum: "bg-[#efe9f6] text-[#5b3f86]", coral: "bg-coral-50 text-[#a23f22]", gray: "bg-[#eef0f3] text-[#4a5468]" }[tone];
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-[3px] text-xs font-semibold", t)}>{children}</span>;
}

/** Notice box, e.g. for legal templates or errors. */
export function Note({ children, tone = "gold" }: { children: ReactNode; tone?: "gold" | "coral" | "teal" }) {
  const t = { gold: "bg-gold-50 text-[#5e4508]", coral: "bg-coral-50 text-[#8a2f16]", teal: "bg-teal-50 text-teal-600" }[tone];
  return <div role={tone === "coral" ? "alert" : undefined} className={cn("rounded-[10px] px-3.5 py-3 text-sm", t)}>{children}</div>;
}
