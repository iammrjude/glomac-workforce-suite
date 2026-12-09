"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Delete } from "lucide-react";

function Go({ ready }: { ready: boolean }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={!ready || pending} className="btn bp col-span-3 h-16 text-[18px] disabled:opacity-50">{pending ? "Checking…" : "Clock in or out"}</button>;
}

/** A large 4-digit PIN pad for the shared tablet. Typing on a keyboard works too. */
export function PinPad({ disabled }: { disabled?: boolean }) {
  const [pin, setPin] = useState("");
  const add = (d: string) => setPin((p) => (p.length < 4 ? p + d : p));
  return (
    <div className="flex flex-col items-center gap-4">
      <label htmlFor="pin" className="text-[15px] font-semibold text-ink">Enter your 4-digit PIN</label>
      <input id="pin" name="pin" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" autoComplete="off" type="password" maxLength={4} disabled={disabled} className="inp h-14 w-48 text-center text-[28px] tracking-[0.5em]" aria-describedby="pin-hint" />
      <span id="pin-hint" className="sr-only">Four numbers</span>
      <div className="grid w-full max-w-xs grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button key={d} type="button" disabled={disabled} onClick={() => add(d)} className="h-16 rounded-[14px] border border-line bg-white font-display text-[24px] font-bold text-ink active:bg-surface disabled:opacity-40">{d}</button>)}
        <button type="button" disabled={disabled} onClick={() => setPin("")} className="h-16 rounded-[14px] text-[15px] font-semibold text-muted active:bg-surface">Clear</button>
        <button type="button" disabled={disabled} onClick={() => add("0")} className="h-16 rounded-[14px] border border-line bg-white font-display text-[24px] font-bold text-ink active:bg-surface disabled:opacity-40">0</button>
        <button type="button" disabled={disabled} onClick={() => setPin((p) => p.slice(0, -1))} aria-label="Delete last number" className="grid h-16 place-items-center rounded-[14px] text-muted active:bg-surface"><Delete size={24} aria-hidden /></button>
        <Go ready={pin.length === 4 && !disabled} />
      </div>
    </div>
  );
}
