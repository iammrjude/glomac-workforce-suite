import type { ReactNode } from "react";

/** Centered message used by "not found", "no access" and "something went wrong" (designs O4–O6). */
export function StatePanel({ big, title, text, children, code }: { big: string; title: string; text: ReactNode; children?: ReactNode; code?: string }) {
  return (
    <div className="mx-auto flex w-full max-w-140 flex-col items-center gap-4 py-14 text-center md:py-20">
      <div className="font-display text-[80px] font-extrabold leading-none tracking-[-.03em] text-line md:text-[96px]">{big}</div>
      <h1>{title}</h1>
      <p className="text-[15px] leading-relaxed text-muted">{text}</p>
      {code ? <p className="rounded-lg bg-white px-3 py-1.5 font-mono text-[13px] text-muted ring-1 ring-line">Error code: {code}</p> : null}
      {children ? <div className="mt-2 flex flex-wrap justify-center gap-2.5">{children}</div> : null}
    </div>
  );
}
