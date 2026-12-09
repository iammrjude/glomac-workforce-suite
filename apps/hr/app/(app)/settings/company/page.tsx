import type { Metadata } from "next";
import { Wand2 } from "lucide-react";
import { Card, LinkBtn, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { saveCompany } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Company and branding" };

/** L1: how the company appears everywhere in the app, on payslips, certificates and the careers page. */
export default async function CompanyPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const c = ctx.company;
  const f = (id: string, label: string, v?: string | null, o: { type?: string; hint?: string; ph?: string } = {}) => <div className="field"><label htmlFor={id}>{label}</label><input id={id} name={id} type={o.type ?? "text"} className="inp" defaultValue={v ?? ""} placeholder={o.ph} />{o.hint ? <span className="hint">{o.hint}</span> : null}</div>;
  return (
    <form action={saveCompany} className="flex flex-col gap-5">
      <PageHead title="Company and branding" sub="How your company appears everywhere in the app" crumbs={[{ label: "Settings" }]} actions={<><LinkBtn href="/setup/1" icon={Wand2}>Run setup wizard</LinkBtn><Submit>Save changes</Submit></>} />
      <Card title="Company details">
        <div className="grid gap-4 sm:grid-cols-2">
          {f("name", "Company name", c.name)}{f("legalName", "Legal name", c.legalName)}
          {f("industry", "Industry", c.industry)}{f("email", "HR email", c.email, { type: "email" })}
          {f("phone", "Phone", c.phone, { type: "tel" })}{f("website", "Website", c.website)}
          <div className="sm:col-span-2">{f("address", "Address", c.address)}</div>
          {f("state", "State (for PAYE)", c.state, { hint: "PAYE goes to this state’s Internal Revenue Service" })}{f("workStarts", "Work starts", c.workStarts, { type: "time", hint: "Clock-ins after this plus 15 minutes count as late" })}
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
  );
}
