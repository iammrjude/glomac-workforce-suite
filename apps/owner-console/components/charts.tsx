import { nairaShort } from "@/lib/data";

/** Monthly recurring revenue as columns; the current month is the dark one. */
export function MrrBars({ data }: { data: Array<{ key: string; label: string; value: number }> }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure className="m-0">
      <div className="flex h-50 items-end gap-3 border-b border-line sm:gap-6" aria-hidden>
        {data.map((d, i) => {
          const last = i === data.length - 1;
          return (
            <div key={d.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[11px] font-bold whitespace-nowrap text-ink tabular-nums sm:text-[12.5px]">{nairaShort(d.value)}</span>
              <span className="block w-full max-w-11.5 rounded-t-[4px]" style={{ height: `${Math.max(2, (d.value / max) * 150)}px`, background: last ? "#2a9d8f" : "#a8d8d0" }} />
            </div>
          );
        })}
      </div>
      <div className="flex gap-3 pt-2 sm:gap-6" aria-hidden>{data.map((d) => <span key={d.key} className="min-w-0 flex-1 text-center text-[12.5px] text-muted">{d.label}</span>)}</div>
      <div className="sr-only"><table><caption>Monthly recurring revenue</caption><tbody>{data.map((d) => <tr key={d.key}><th scope="row">{d.label}</th><td>{nairaShort(d.value)}</td></tr>)}</tbody></table></div>
    </figure>
  );
}

/** One bar split by share, with a legend that names each part (so colour is never the only clue). */
export function ShareBar({ parts }: { parts: Array<{ key: string; label: string; value: number; color: string; text: string }> }) {
  const sum = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div>
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-[4px]" aria-hidden>
        {parts.filter((p) => p.value > 0).map((p) => <span key={p.key} style={{ width: `${(p.value / sum) * 100}%`, background: p.color }} />)}
      </div>
      <ul className="mt-5 flex flex-col gap-3 text-[14.5px]">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2.5"><span className="size-3 shrink-0 rounded-[3px]" style={{ background: p.color }} aria-hidden />{p.label}</span>
            <b className="font-semibold tabular-nums">{p.text}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal bars with the percentage on the right (Usage → Features used). */
export function PctBars({ items }: { items: Array<{ label: string; value: number }> }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((i) => (
        <li key={i.label} className="grid grid-cols-[84px_minmax(0,1fr)_40px] items-center gap-3 text-[13px]">
          <span className="truncate">{i.label}</span>
          <span className="bar" role="progressbar" aria-label={i.label} aria-valuenow={Math.round(i.value)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${i.value}%`, background: "#3d5a80" }} /></span>
          <b className="text-right tabular-nums">{Math.round(i.value)}%</b>
        </li>
      ))}
    </ul>
  );
}
