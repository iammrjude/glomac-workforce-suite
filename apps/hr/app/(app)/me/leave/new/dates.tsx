"use client";

import { useState } from "react";

/** Counts weekdays as the dates change (public holidays are taken off when the request is saved). */
function weekdays(a: string, b: string): number {
  if (!a || !b) return 0;
  const s = new Date(`${a}T00:00:00Z`), e = new Date(`${b}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  let n = 0;
  for (const d = new Date(s); d <= e; d.setUTCDate(d.getUTCDate() + 1)) if (d.getUTCDay() % 6 !== 0) n++;
  return n;
}

export function LeaveDates({ start, end }: { start?: string; end?: string }) {
  const [a, setA] = useState(start ?? "");
  const [b, setB] = useState(end ?? "");
  const n = weekdays(a, b);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="field"><label htmlFor="start">First day</label><input id="start" name="start" type="date" required className="inp" value={a} onChange={(ev) => { setA(ev.target.value); if (!b || ev.target.value > b) setB(ev.target.value); }} /></div>
        <div className="field"><label htmlFor="end">Last day</label><input id="end" name="end" type="date" required className="inp" min={a || undefined} value={b} onChange={(ev) => setB(ev.target.value)} /></div>
      </div>
      <div className="rounded-[10px] bg-surface px-4 py-3 text-[14px]" aria-live="polite">
        {n ? <>{n} working day{n === 1 ? "" : "s"} <span className="text-muted">(weekends not counted; public holidays are taken off too)</span></> : <span className="text-muted">Choose your first and last day.</span>}
      </div>
    </>
  );
}
