// apps/hr/app/(app)/settings/company/page.tsx
import type { Metadata } from "next";
import { Wand2 } from "lucide-react";
import { Card, LinkBtn, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { saveBranchGeo, saveCompany, saveRules } from "../actions";
import { UseMyLocation } from "@/components/clock-capture";
import { rulesOf } from "@workforce/db";

export const instant = false;
export const metadata: Metadata = { title: "Company and branding" };

/** L1: how the company appears everywhere in the app, on payslips, certificates and the careers page. */
export default async function CompanyPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const c = ctx.company;
  const f = (id: string, label: string, v?: string | null, o: { type?: string; hint?: string; ph?: string } = {}) => <div className="field"><label htmlFor={id}>{label}</label><input id={id} name={id} type={o.type ?? "text"} className="inp" defaultValue={v ?? ""} placeholder={o.ph} />{o.hint ? <span className="hint">{o.hint}</span> : null}</div>;
  const rules = rulesOf(c);
  const geo = new Map((c.branchGeo ?? []).map((b) => [b.name ?? "", b]));
  const branches = (c.locations?.length ? c.locations : ["Head office"]).filter(Boolean);
  const key = (n: string) => n.replace(/[^a-z0-9]/gi, "_");
  const num = (id: string, label: string, v: number, o: { min: number; max: number; step?: number; hint?: string }) => <div className="field"><label htmlFor={id}>{label}</label><input id={id} name={id} type="number" inputMode="decimal" min={o.min} max={o.max} step={o.step ?? 1} className="inp" defaultValue={v} />{o.hint ? <span className="hint">{o.hint}</span> : null}</div>;
  return (
    <div className="flex flex-col gap-5">
    <form action={saveCompany} className="flex flex-col gap-5">
      <PageHead title="Company and branding" sub="How your company appears everywhere in the app" crumbs={[{ label: "Settings" }]} actions={<><LinkBtn href="/setup/1" icon={Wand2}>Run setup wizard</LinkBtn><Submit>Save changes</Submit></>} />
      <Card title="Company details">
        <div className="grid gap-4 sm:grid-cols-2">
          {f("name", "Company name", c.name)}{f("legalName", "Legal name", c.legalName)}
          {f("industry", "Industry", c.industry)}{f("email", "HR email", c.email, { type: "email" })}
          {f("phone", "Phone", c.phone, { type: "tel" })}{f("website", "Website", c.website)}
          <div className="sm:col-span-2">{f("address", "Address", c.address)}</div>
          {f("state", "State (for PAYE)", c.state, { hint: "PAYE goes to this state’s Internal Revenue Service" })}{f("workStarts", "Work starts", c.workStarts, { type: "time", hint: `Clock-ins more than ${rules.lateAfterMinutes} minutes after this count as late` })}
          {f("rcNumber", "RC number", c.rcNumber)}{f("tin", "Tax ID (TIN)", c.tin)}
        </div>
      </Card>
      <Card title="Logo and colours" sub="Your initials stand in for a logo; upload support is coming.">
        <div className="grid gap-4 sm:grid-cols-4">
          {f("initials", "Initials", c.initials, { hint: "Up to 3 letters" })}
          <div className="field"><label htmlFor="primary">Main colour</label><input id="primary" name="primary" type="color" className="inp p-1!" defaultValue={c.colors?.primary ?? "#14213D"} /></div>
          <div className="field"><label htmlFor="accent">Buttons</label><input id="accent" name="accent" type="color" className="inp p-1!" defaultValue={c.colors?.accent ?? "#1F7A70"} /></div>
          <div className="field"><label htmlFor="highlight">Highlight</label><input id="highlight" name="highlight" type="color" className="inp p-1!" defaultValue={c.colors?.highlight ?? "#E9B949"} /></div>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-xl p-4" style={{ background: c.colors?.primary ?? "#14213D" }}>
          <span className="grid size-10 place-items-center rounded-[10px] font-display font-extrabold" style={{ background: c.colors?.highlight ?? "#E9B949", color: c.colors?.primary ?? "#14213D" }}>{c.initials}</span>
          <b className="font-display text-white">{c.name}</b>
          <span className="ml-auto rounded-lg px-3 py-1.5 text-[13px] font-semibold text-white" style={{ background: c.colors?.accent ?? "#1F7A70" }}>Button</span>
        </div>
      </Card>
      <Card title="Careers page" sub="Shown on your public careers page">
        <div className="flex flex-col gap-4">
          {f("careersHeadline", "Headline", c.careersHeadline, { ph: "e.g. Join a team that keeps Lagos stocked." })}
          <div className="field"><label htmlFor="careersIntro">Intro</label><textarea id="careersIntro" name="careersIntro" rows={2} className="inp" defaultValue={c.careersIntro ?? ""} /></div>
          <div className="field"><label htmlFor="about">About the company</label><textarea id="about" name="about" rows={4} className="inp" defaultValue={c.about ?? ""} /></div>
          {f("certPrefix", "Certificate prefix", c.certPrefix || c.initials, { hint: "Appears in certificate numbers" })}
        </div>
      </Card>
    </form>

    <form id="rules" action={saveRules} className="scroll-mt-20">
      <Card title="Work rules" sub="Used for lateness, timesheets, overtime, payday and the kiosk" action={<Submit small>Save work rules</Submit>}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {num("lateAfterMinutes", "Late after (minutes)", rules.lateAfterMinutes, { min: 0, max: 120, hint: "Minutes after work starts before a clock-in counts as late" })}
          {num("overtimeAfterHours", "Overtime after (hours a week)", rules.overtimeAfterHours, { min: 20, max: 80, step: 0.5 })}
          {num("overtimeRate", "Overtime rate (×)", rules.overtimeRate, { min: 1, max: 3, step: 0.05, hint: "1.5 means time and a half" })}
          <div className="field"><label htmlFor="paydayKind">Payday</label>
            <select id="paydayKind" name="paydayKind" className="inp" defaultValue={rules.payday ? "day" : "last"}><option value="day">A fixed day of the month</option><option value="last">The last working day</option></select>
          </div>
          {num("payday", "Day of the month (1–28)", rules.payday || 28, { min: 1, max: 28, hint: "Used when payday is a fixed day" })}
          <div className="field"><label className="flex items-center gap-2.5 pt-7 text-[14px]"><input type="checkbox" name="kioskPhoto" defaultChecked={rules.kioskPhoto} className="size-4 accent-teal" />Take a photo at the kiosk</label><span className="hint">The tablet takes a small photo at clock-in and clock-out, to stop one person clocking in for another</span></div>
          {num("photoDays", "Keep kiosk photos for (days)", rules.photoDays, { min: 7, max: 90, hint: "Deleted automatically after this (7 to 90 days)" })}
        </div>
      </Card>
    </form>

    <form id="branches" action={saveBranchGeo} className="scroll-mt-20">
      <Card title="Branch locations" sub="For the location check on phone clock-in. Leave a branch empty for no check there." action={<Submit small>Save locations</Submit>}>
        <div className="flex flex-col gap-4">
          {branches.map((b) => {
            const g = geo.get(b);
            return (
              <div key={b} className="grid items-end gap-3 rounded-[12px] border border-line p-4 sm:grid-cols-[1.2fr_1fr_1fr_0.8fr_auto]">
                <input type="hidden" name="branch" value={b} />
                <div><b className="text-[14px]">{b}</b><p className="text-[12px] text-muted">{g ? "Location check on" : "No check"}</p></div>
                <div className="field"><label htmlFor={`lat_${key(b)}`}>Latitude</label><input id={`lat_${key(b)}`} name={`lat_${key(b)}`} inputMode="decimal" className="inp" defaultValue={g?.lat ?? ""} placeholder="6.428100" /></div>
                <div className="field"><label htmlFor={`lng_${key(b)}`}>Longitude</label><input id={`lng_${key(b)}`} name={`lng_${key(b)}`} inputMode="decimal" className="inp" defaultValue={g?.lng ?? ""} placeholder="3.421900" /></div>
                <div className="field"><label htmlFor={`radius_${key(b)}`}>Allowed distance (m)</label><input id={`radius_${key(b)}`} name={`radius_${key(b)}`} type="number" min={50} max={2000} step={10} className="inp" defaultValue={g?.radius ?? 200} /></div>
                <UseMyLocation latName={`lat_${key(b)}`} lngName={`lng_${key(b)}`} />
              </div>
            );
          })}
          <p className="text-[12.5px] text-muted">Stand in the office and tap “Use my current location”, or copy the coordinates from Google Maps (press and hold on the map). 200 m suits most offices; use more for large sites like factories. Staff who work away from the office can be allowed to clock in from anywhere on their staff record. Branches come from Settings → Departments & locations.</p>
        </div>
      </Card>
    </form>
    </div>
  );
}
