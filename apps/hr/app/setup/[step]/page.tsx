import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Check } from "lucide-react";
import { Employee, STAFF_TYPES } from "@workforce/db";
import { Submit } from "@/components/client";
import { cn } from "@/components/ui";
import { staffLabel } from "@/lib/data";
import { balances } from "@/lib/leave";
import { HALF_SEAT } from "@/lib/metrics";
import { INDUSTRIES, NG_STATES, SIZES } from "@/lib/ng";
import { getCtx } from "@/lib/session";
import { saveStep } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Set up your workspace" };

const STEPS: Array<[string, string]> = [["Company details", "Name, address and registration"], ["Logo and colours", "Make it look like you"], ["Structure", "Departments and locations"], ["Staff types", "Who works for you"], ["Modules", "Choose what to switch on"], ["Your account", "Your sign-in details"]];
const PRIMARY = ["#14213D", "#1B3A57", "#2D1E4A", "#0F3D33", "#3B2416"];
const ACCENT = ["#1F7A70", "#2563A8", "#7A3FB0", "#B4462F", "#2F7A3A"];
const HIGHLIGHT = ["#E9B949", "#F28C28", "#D94F70", "#3FB6A8", "#A3C93A"];
const MODS: Array<[string, string, string]> = [
  ["hiring", "Recruitment and careers page", "Job postings, pipeline, interviews, offers"], ["leave", "Leave management", "Requests, approvals, balances, team calendar"],
  ["attendance", "Time and attendance", "Clock in and out, timesheets, attendance"], ["payroll", "Payroll", "PAYE, pension, NHF, payslips, bank files"],
  ["performance", "Performance", "Review cycles and goals"], ["training", "Training and certificates", "Courses, enrolments, certificates"],
  ["interns", "Programmes", "Interns, SIWES, graduate trainees and NYSC"], ["projects", "Projects", "Team assignments"],
  ["messages", "Messages", "Chat with anyone at the company"], ["meetings", "Meeting rooms", "A Meet, Zoom or Teams room for each team"], ["reports", "Analytics and reports", "Dashboards and exports"],
];
const PROBATION: Record<string, string> = { full_time: "3 months", contract: "1 month", part_time: "3 months", casual: "—", intern: "—", nysc: "—", apprentice: "—", consultant: "—" };

function Swatches({ name, colors, value, label }: { name: string; colors: string[]; value?: string | null; label: string }) {
  const all = value && !colors.includes(value.toUpperCase()) ? [value, ...colors] : colors;
  return (
    <fieldset><legend className="mb-2 text-[13px] font-semibold text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">{all.map((c, i) => <label key={c} className="cursor-pointer"><input type="radio" name={name} value={c} defaultChecked={value ? value.toUpperCase() === c.toUpperCase() : i === 0} className="peer sr-only" /><span className="block size-10 rounded-[10px] ring-offset-2 peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:ring-2 peer-focus-visible:ring-teal" style={{ background: c }} /><span className="sr-only">{c}</span></label>)}</div>
    </fieldset>
  );
}

/** D1–D6: the first-run setup wizard. */
export default async function SetupStep({ params }: PageProps<"/setup/[step]">) {
  const ctx = await getCtx();
  if (!["owner", "hr"].includes(ctx.role)) redirect("/dashboard");
  const step = Number((await params).step);
  if (!Number.isInteger(step) || step < 1 || step > 6) notFound();
  const c = ctx.company;
  const counts = step === 3 ? new Map((await Employee.aggregate<{ _id: string; n: number }>([{ $match: { companyId: c._id, status: { $ne: "exited" } } }, { $group: { _id: "$department", n: { $sum: 1 } } }])).map((x) => [x._id, x.n])) : new Map();
  const field = (id: string, label: string, v?: string | null, o: { type?: string; hint?: string; req?: boolean; span?: boolean; auto?: string } = {}) => <div className={cn("field", o.span && "sm:col-span-2")}><label htmlFor={id}>{label}</label><input id={id} name={id} type={o.type ?? "text"} className="inp" defaultValue={v ?? ""} required={o.req} autoComplete={o.auto} />{o.hint ? <span className="hint">{o.hint}</span> : null}</div>;
  const sel = (id: string, label: string, opts: string[], v?: string | null) => <div className="field"><label htmlFor={id}>{label}</label><select id={id} name={id} className="inp" defaultValue={v || ""}><option value="">Choose…</option>{opts.map((o) => <option key={o}>{o}</option>)}</select></div>;
  const head = [
    ["Tell us about your company", "This appears on payslips, offer letters and certificates. You can change it later."],
    [`Make it look like ${c.name.split(" ")[0]}`, "Your staff see your colours everywhere: the app, payslips and certificates."],
    ["Departments and locations", "Used for reports, approvals and who sees what. You can change these any time."],
    ["Who works for you?", "Tick every kind of worker you have. Each one gets its own leave, pay and seat rules; fine-tune them later in Settings."],
    ["Choose what to switch on", "Start with what you need now. Employee records, self-service, announcements and notifications are always on."],
    ["Your admin account", "You’ll be the first administrator. You can invite HR, managers and staff next."],
  ][step - 1]!;

  return (
    <div className="mx-auto grid max-w-295 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:py-10">
      <aside className="flex flex-col gap-5">
        <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-[10px] bg-navy font-display text-[14px] font-extrabold text-gold">WS</span><span><b className="block font-display text-[15px]">Workforce Suite</b><span className="text-[12.5px] text-muted">Set up your workspace</span></span></div>
        <p className="text-[13px] font-semibold text-muted">Step {step} of 6 · about 6 minutes</p>
        <div className="h-1.5 rounded-full bg-line lg:hidden"><div className="h-full rounded-full bg-teal" style={{ width: `${(step / 6) * 100}%` }} /></div>
        <ol className="hidden flex-col gap-1 lg:flex">
          {STEPS.map(([t, s], i) => {
            const n = i + 1, doneStep = n < step || n <= (c.setupStep ?? 0);
            const inner = <><span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold", n === step ? "bg-navy text-white" : doneStep ? "bg-teal text-white" : "bg-[#eef0f3] text-muted")}>{doneStep && n !== step ? <Check size={14} aria-hidden /> : n}</span><span><b className={cn("block text-[14px]", n === step ? "text-ink" : "text-[#3a4456]")}>{t}</b><span className="text-[12.5px] text-muted">{s}</span></span></>;
            return <li key={t}>{doneStep || n === step ? <Link href={`/setup/${n}`} aria-current={n === step ? "step" : undefined} className={cn("flex items-start gap-3 rounded-[10px] p-2.5 text-inherit no-underline", n === step ? "bg-white shadow-sm" : "hover:bg-white/60")}>{inner}</Link> : <div className="flex items-start gap-3 p-2.5 opacity-70">{inner}</div>}</li>;
          })}
        </ol>
        <p className="hidden text-[12.5px] text-muted lg:block">Need help? Call +234 800 000 0000.</p>
      </aside>

      <form action={saveStep} className="card flex min-w-0 flex-col gap-5 p-5 sm:p-8">
        <input type="hidden" name="step" value={step} />
        <div><h1 className="font-display text-[22px] font-extrabold sm:text-[26px]">{head[0]}</h1><p className="mt-1 text-[14.5px] text-muted">{head[1]}</p></div>

        {step === 1 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {field("name", "Company name", c.name, { req: true, span: true })}
            {sel("industry", "Industry", INDUSTRIES, c.industry)}{sel("size", "Number of people", SIZES, c.size)}
            {sel("state", "State", NG_STATES, c.state)}{field("address", "Head office address", c.address)}
            {field("rcNumber", "CAC registration (RC) number", c.rcNumber, { hint: "Optional now; needed before you run payroll" })}{field("tin", "Tax ID (TIN)", c.tin, { hint: "Optional now" })}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="flex flex-col gap-5">
            {field("initials", "Logo initials", c.initials, { hint: "Up to 3 letters. Logo upload is coming; your initials stand in until then." })}
            <Swatches name="primary" label="Main colour · side menu and headers" colors={PRIMARY} value={c.colors?.primary} />
            <Swatches name="accent" label="Button colour" colors={ACCENT} value={c.colors?.accent} />
            <Swatches name="highlight" label="Highlight colour" colors={HIGHLIGHT} value={c.colors?.highlight} />
          </div>
        ) : null}

        {step === 3 ? (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="field"><label htmlFor="departments">Departments, one per line</label><textarea id="departments" name="departments" rows={9} className="inp" defaultValue={(c.departments ?? []).join("\n")} /><span className="hint">{(c.departments ?? []).map((d) => `${d}: ${counts.get(d) ?? 0}`).join(" · ") || "e.g. Operations, Finance, Sales"}</span></div>
            <div className="field"><label htmlFor="locations">Locations, one per line</label><textarea id="locations" name="locations" rows={9} className="inp" defaultValue={(c.locations ?? []).join("\n")} placeholder={"Head office, Victoria Island\nIkeja warehouse"} /><span className="hint">Offices, warehouses and sites where people clock in</span></div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="tw rounded-xl!">
            <table className="t">
              <thead><tr><th>Staff type</th><th className="hidden sm:table-cell">Probation</th><th className="num">Annual leave</th><th className="num">Counts as</th></tr></thead>
              <tbody>{STAFF_TYPES.map((t) => <tr key={t}><td><label className="flex items-center gap-3"><input type="checkbox" name="type" value={t} defaultChecked={(c.staffTypes ?? STAFF_TYPES).includes(t)} className="size-4 accent-teal" /><b className="font-semibold">{staffLabel(t)}</b></label></td><td className="hidden sm:table-cell">{PROBATION[t]}</td><td className="num">{balances(c, { staffType: t, leaveTaken: {} } as never).find((b) => b.key === "annual")?.days ?? 0} days</td><td className="num">{HALF_SEAT.includes(t) ? "½ seat" : "1 seat"}</td></tr>)}</tbody>
            </table>
          </div>
        ) : null}

        {step === 5 ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {MODS.map(([k, t, d]) => <li key={k}><label className="flex h-full cursor-pointer items-start gap-3 rounded-xl border border-line p-4 has-checked:border-teal has-checked:bg-teal-50"><input type="checkbox" name="m" value={k} defaultChecked={(c.modules ?? []).includes(k)} className="mt-0.5 size-4 accent-teal" /><span><b className="block text-[14px]">{t}</b><span className="text-[12.5px] text-muted">{d}</span></span></label></li>)}
          </ul>
        ) : null}

        {step === 6 ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {field("name", "Full name", ctx.user.name, { req: true, auto: "name" })}{field("jobTitle", "Job title", ctx.employee?.jobTitle)}
              {field("email", "Work email", ctx.user.email, { type: "email", req: true, auto: "email" })}{field("phone", "Phone", ctx.employee?.phone, { type: "tel", hint: "For sign-in codes", auto: "tel" })}
            </div>
            <p className="rounded-[10px] bg-surface px-4 py-3 text-[13.5px] text-muted">You set your password when you confirmed your email. You can change it any time from My profile.</p>
            <label className="flex items-start gap-3 text-[14px]"><input type="checkbox" name="twoFactor" defaultChecked={!!c.security?.twoFactor} className="mt-1 size-4 accent-teal" />Ask owner and HR for a sign-in code (recommended)</label>
            <label className="flex items-start gap-3 text-[14px]"><input type="checkbox" name="terms" required className="mt-1 size-4 accent-teal" />I agree to the Terms of service and Data processing agreement</label>
            {c.status === "trial" && c.trialEndsAt ? <p className="text-[13px] text-teal">Your free trial runs until {new Date(c.trialEndsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}. No card needed.</p> : null}
          </>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          {step > 1 ? <Link href={`/setup/${step - 1}`} className="btn bs">Back</Link> : <Link href="/dashboard" className="btn bs">Skip for now</Link>}
          <Submit>{step === 6 ? "Finish setup" : "Continue"}</Submit>
        </div>
      </form>
    </div>
  );
}
