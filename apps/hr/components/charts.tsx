import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "./ui";

/** Simple column chart; the last column is highlighted (designs A2, I6). Values are labelled, so colour isn't the only cue. */
export function Columns({ data, highlight = "#2a9d8f", base = "#a8d8d0", height = 150, format = (n: number) => String(n), label }: {
  data: Array<{ label: string; value: number }>; highlight?: string; base?: string; height?: number; format?: (n: number) => string; label: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure className="m-0" aria-label={label}>
      <div className="flex items-end gap-3 border-b border-line sm:gap-5" style={{ height: height + 28 }}>
        {data.map((d, i) => {
          const last = i === data.length - 1;
          return (
            <div key={d.label + i} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center">
              <span className="mb-1.5 text-[12.5px] font-semibold text-ink">{format(d.value)}</span>
              <span className="mx-auto block w-full max-w-11 rounded-t-md" style={{ height: Math.max(4, (d.value / max) * height), background: last ? highlight : base }} />
            </div>
          );
        })}
      </div>
      <div className="flex gap-3 pt-2 sm:gap-5">
        {data.map((d, i) => <span key={d.label + i} className="min-w-0 flex-1 truncate text-center text-[12.5px] text-muted">{d.label}</span>)}
      </div>
      <figcaption className="sr-only">{data.map((d) => `${d.label}: ${format(d.value)}`).join(", ")}</figcaption>
    </figure>
  );
}

/** Horizontal bars with a label and a number (design A1 "People by staff type"). */
export function HBars({ items, color = "#2a9d8f", suffix = "", format }: { items: Array<{ label: ReactNode; value: number; key?: string }>; color?: string; suffix?: string; format?: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="flex flex-col gap-3">
      {items.map((i, n) => (
        <li key={i.key ?? n} className={cn("grid items-center gap-3", format ? "grid-cols-[96px_minmax(0,1fr)_auto] sm:grid-cols-[120px_minmax(0,1fr)_auto]" : "grid-cols-[96px_minmax(0,1fr)_36px] sm:grid-cols-[110px_minmax(0,1fr)_40px]")}>
          <span className="truncate text-[13.5px] text-ink">{i.label}</span>
          <span className="block h-3 overflow-hidden rounded-full bg-[#eef0f3]"><span className="block h-full rounded-full" style={{ width: `${(i.value / max) * 100}%`, background: color }} /></span>
          <span className="text-right text-[13.5px] font-semibold whitespace-nowrap tabular-nums">{format ? format(i.value) : i.value}{suffix}</span>
        </li>
      ))}
    </ul>
  );
}

/** Ticked approval steps (payroll: Prepared → HR → Finance → Owner → Paid). */
export function StepChecks({ steps, done, cols = 2 }: { steps: string[]; done: number; cols?: 1 | 2 }) {
  return (
    <ul className={cn("grid gap-x-6 gap-y-2.5", cols === 2 && "grid-cols-2")}>
      {steps.map((s, i) => (
        <li key={s} className={cn("flex items-center gap-2.5 text-[13.5px]", i < done ? "font-semibold text-ink" : "text-muted")}>
          <span className={cn("grid size-5.5 shrink-0 place-items-center rounded-full", i < done ? "bg-teal text-white" : "border-[1.5px] border-[#c9ced6] bg-white")}>
            {i < done ? <Check size={13} strokeWidth={3} aria-hidden /> : null}
          </span>
          {s}<span className="sr-only">{i < done ? " (done)" : " (to do)"}</span>
        </li>
      ))}
    </ul>
  );
}

/** Numbered progress line (setup wizard, application tracker). */
export function StepLine({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-2 text-[12.5px]">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          <span className={cn("grid size-6 place-items-center rounded-full text-[11px] font-bold", i < current ? "bg-teal text-white" : i === current ? "bg-navy text-white" : "bg-[#eef0f3] text-muted")}>{i < current ? "✓" : i + 1}</span>
          <span className={i === current ? "font-semibold text-ink" : "text-muted"}>{s}</span>
          {i < steps.length - 1 ? <span className="h-px w-5 bg-line" aria-hidden /> : null}
        </li>
      ))}
    </ol>
  );
}

/** Stacked columns with a legend and a total on each column. Each series keeps its colour whatever is shown. */
export function StackColumns({ data, series, height = 170, label }: {
  data: Array<{ label: string; values: number[] }>; series: Array<{ name: string; color: string }>; height?: number; label: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.values.reduce((a, b) => a + b, 0)));
  return (
    <figure className="m-0" aria-label={label}>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#3a4456]">{series.map((s) => <li key={s.name} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />{s.name}</li>)}</ul>
      <div className="flex items-end gap-1.5 border-b border-line sm:gap-3" style={{ height: height + 24 }}>
        {data.map((d, i) => {
          const total = d.values.reduce((a, b) => a + b, 0);
          return (
            <div key={d.label + i} className="group flex h-full min-w-0 flex-1 flex-col justify-end text-center" title={`${d.label}: ${series.map((s, n) => `${s.name} ${d.values[n]}`).join(", ")}`}>
              <span className="mb-1 text-[11.5px] font-semibold text-ink tabular-nums">{total}</span>
              <span className="mx-auto flex w-full max-w-9.5 flex-col-reverse gap-0.5">
                {d.values.map((v, n) => (v ? <span key={n} className="block w-full first:rounded-b-none last:rounded-t-sm" style={{ height: Math.max(2, (v / max) * height - 2), background: series[n]!.color }} /> : null))}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-1.5 pt-2 sm:gap-3">{data.map((d, i) => <span key={d.label + i} className="min-w-0 flex-1 truncate text-center text-[11.5px] text-muted">{d.label}</span>)}</div>
      <div className="sr-only"><table><caption>{label}</caption><thead><tr><th>Month</th>{series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead><tbody>{data.map((d, i) => <tr key={i}><td>{d.label}</td>{d.values.map((v, n) => <td key={n}>{v}</td>)}</tr>)}</tbody></table></div>
    </figure>
  );
}
