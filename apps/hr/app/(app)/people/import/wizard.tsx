// apps/hr/app/(app)/people/import/wizard.tsx
"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Check, FileSpreadsheet, Upload } from "lucide-react";
import { Submit } from "@/components/client";

const FIELDS = [
  { key: "name", label: "Full name", need: true, guess: /^(full ?)?name|employee/i },
  { key: "email", label: "Email", guess: /mail/i },
  { key: "phone", label: "Phone", guess: /phone|mobile|tel/i },
  { key: "department", label: "Department", need: true, guess: /dep/i },
  { key: "jobTitle", label: "Job title", guess: /title|role|position|job/i },
  { key: "staffType", label: "Staff type", guess: /type|category|class/i },
  { key: "startDate", label: "Start date", guess: /start|join|date/i },
  { key: "monthlyGross", label: "Monthly gross", guess: /gross|salary|pay/i },
] as const;
type Key = (typeof FIELDS)[number]["key"];
const TYPES: Record<string, string> = { "full time": "full_time", "full-time": "full_time", fulltime: "full_time", permanent: "full_time", contract: "contract", "part time": "part_time", "part-time": "part_time", casual: "casual", intern: "intern", siwes: "intern", nysc: "nysc", corper: "nysc", apprentice: "apprentice", consultant: "consultant" };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Read a CSV file, including quoted cells with commas. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

function toDate(s: string): string {
  const t = s.trim();
  if (!t) return "";
  const dmy = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const d = dmy ? new Date(Date.UTC(+dmy[3]!, +dmy[2]! - 1, +dmy[1]!)) : new Date(t);
  return Number.isNaN(d.getTime()) || d.getUTCFullYear() < 1950 ? "invalid" : d.toISOString().slice(0, 10);
}

export function ImportWizard({ existing, action }: { existing: string[]; action: (fd: FormData) => Promise<void> }) {
  const [file, setFile] = useState("");
  const [head, setHead] = useState<string[]>([]);
  const [body, setBody] = useState<string[][]>([]);
  const [map, setMap] = useState<Record<Key, number>>({} as Record<Key, number>);
  const [err, setErr] = useState("");
  const known = useMemo(() => new Set(existing.map((e) => e.toLowerCase())), [existing]);

  async function load(f: File | undefined) {
    setErr("");
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) { setErr("Save your spreadsheet as CSV first (in Excel: File → Save As → CSV), then upload that file."); return; }
    if (f.size > 2_000_000) { setErr("That file is over 2 MB. Split it into smaller files."); return; }
    const rows = parseCsv(await f.text());
    if (rows.length < 2) { setErr("That file has no rows under the header."); return; }
    const h = rows[0]!.map((x) => x.trim());
    const m = {} as Record<Key, number>;
    for (const fl of FIELDS) { const i = h.findIndex((c) => fl.guess.test(c)); if (i >= 0 && !Object.values(m).includes(i)) m[fl.key] = i; }
    setFile(f.name); setHead(h); setBody(rows.slice(1)); setMap(m);
  }

  const checked = body.map((r) => {
    const get = (k: Key) => (map[k] !== undefined && map[k] >= 0 ? (r[map[k]] ?? "").trim() : "");
    const email = get("email").toLowerCase();
    const type = TYPES[get("staffType").toLowerCase()] ?? (get("staffType") ? "" : "full_time");
    const start = toDate(get("startDate"));
    const problems: string[] = [];
    if (get("name").length < 2) problems.push("Name missing");
    if (!get("department")) problems.push("Department missing");
    if (email && !EMAIL.test(email)) problems.push("Invalid email");
    if (start === "invalid") problems.push("Invalid date");
    if (!type) problems.push("Unknown staff type");
    const note = problems.length ? problems.join(" and ") : !email ? "No email: can’t be invited until one is added" : known.has(email) ? "Already exists — will update" : "Ready";
    const tone = problems.length ? "coral" : note === "Ready" ? "teal" : "gold";
    return { row: { name: get("name"), email, phone: get("phone"), department: get("department"), jobTitle: get("jobTitle"), staffType: type || "full_time", startDate: start === "invalid" ? "" : start, monthlyGross: get("monthlyGross") }, note, tone, ok: !problems.length };
  });
  const ready = checked.filter((c) => c.ok);
  const step = !file ? 1 : ready.length ? 3 : 2;

  return (
    <div className="flex flex-col gap-5">
      <ol className="card grid grid-cols-2 gap-3 md:grid-cols-4">
        {["Upload file", "Match columns", "Check and fix", "Import"].map((s, i) => (
          <li key={s} className="flex items-center gap-2.5 text-[14px] font-semibold">
            <span className={`grid size-7 place-items-center rounded-full text-[12px] ${i + 1 < step ? "bg-teal text-white" : i + 1 === step ? "bg-navy text-white" : "bg-[#eef0f3] text-muted"}`}>{i + 1 < step ? <Check size={14} aria-hidden /> : i + 1}</span>{s}
          </li>
        ))}
      </ol>
      {!file ? (
        <label className="card flex cursor-pointer flex-col items-center gap-3 border-2 border-dashed border-[#c3cad5] py-12 text-center hover:border-teal">
          <span className="grid size-12 place-items-center rounded-xl bg-teal-50 text-teal"><Upload size={22} aria-hidden /></span>
          <b className="text-[16px]">Choose your staff list (CSV)</b>
          <span className="max-w-md text-[13px] text-muted">One row per person. Use our template, or your own file — you’ll match the columns next. From Excel, save as CSV first.</span>
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => load(e.target.files?.[0])} />
          {err ? <span role="alert" className="text-[13px] font-semibold text-coral">{err}</span> : null}
        </label>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            <div className="card flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-teal-50 text-teal"><FileSpreadsheet size={18} aria-hidden /></span><div className="min-w-0"><b className="block truncate text-[14px]">{file}</b><span className="text-[12.5px] text-muted">{body.length} rows</span></div><button type="button" className="blink ml-auto" onClick={() => { setFile(""); setBody([]); }}>Change</button></div>
            <div className="card">
              <h2 className="text-[16px]">Match columns</h2>
              <p className="mb-3 text-[12.5px] text-muted">Your column → our field</p>
              <div className="flex flex-col gap-2.5">
                {FIELDS.map((f) => (
                  <label key={f.key} className="grid grid-cols-[1fr_auto_1.2fr] items-center gap-2 text-[13px]">
                    <span className="font-semibold">{f.label}{"need" in f ? " *" : ""}</span><ArrowRight size={14} className="text-muted" aria-hidden />
                    <select className="inp h-9! text-[13px]" value={map[f.key] ?? -1} onChange={(e) => setMap({ ...map, [f.key]: Number(e.target.value) })}>
                      <option value={-1}>Not in file</option>{head.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap gap-2 text-[12px] font-semibold">
              <span className="bdg b-teal">{checked.filter((c) => c.tone === "teal").length} ready</span>
              <span className="bdg b-gold">{checked.filter((c) => c.tone === "gold").length} need a look</span>
              <span className="bdg b-coral">{checked.filter((c) => !c.ok).length} have errors</span>
            </div>
            <div className="card p-0!">
              <h2 className="px-5 pt-5 text-[16px]">Preview · first {Math.min(8, checked.length)} of {checked.length} rows</h2>
              <div className="tw mt-3 rounded-none! border-x-0! border-b-0!">
                <table className="t">
                  <thead><tr><th>Name</th><th>Email</th><th>Department</th><th>Type</th><th>Start</th><th className="num">Monthly gross</th><th>Check</th></tr></thead>
                  <tbody>{checked.slice(0, 8).map((c, i) => <tr key={i}><td className="font-semibold">{c.row.name || "—"}</td><td>{c.row.email || "—"}</td><td>{c.row.department}</td><td>{c.row.staffType.replace("_", "-")}</td><td>{c.row.startDate || "—"}</td><td className="num">{c.row.monthlyGross ? `₦${Number(c.row.monthlyGross.replace(/[₦,\s]/g, "")).toLocaleString()}` : "—"}</td><td><span className={`bdg b-${c.tone}`}>{c.note}</span></td></tr>)}</tbody>
                </table>
              </div>
            </div>
            <form action={action} className="flex flex-wrap items-center justify-between gap-3">
              <input type="hidden" name="rows" value={JSON.stringify(ready.map((c) => c.row))} />
              <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" name="invite" defaultChecked className="size-4 accent-teal" />Email app invitations after import</label>
              <Submit disabled={!ready.length} pending="Importing…">Import {ready.length} {ready.length === 1 ? "person" : "people"}</Submit>
            </form>
            {checked.some((c) => !c.ok) ? <p className="text-[13px] text-muted">Rows with errors are left out. Fix them in your file and upload it again to add them.</p> : null}
          </div>
        </div>
      )}
    </div>
  );
}
