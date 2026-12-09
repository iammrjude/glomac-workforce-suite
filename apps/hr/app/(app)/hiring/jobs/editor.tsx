import { ExternalLink, Save, Send } from "lucide-react";
import { Employee, STAFF_TYPES, type CompanyDoc } from "@workforce/db";
import { Card, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { staffLabel } from "@/lib/data";
import { ago } from "@/lib/time";
import { saveJob } from "../actions";

type J = { _id?: unknown; title?: string; department?: string; location?: string; staffType?: string | null; places?: number | null; closesAt?: Date | null; salaryRange?: string | null; description?: string | null; requirements?: string[]; questions?: Array<{ text?: string | null; kind?: string | null }>; hiringManagerId?: unknown; internalFirst?: boolean | null; status?: string; updatedAt?: Date };
const QKIND: Array<[string, string]> = [["text", "Short answer"], ["yesno", "Yes / no"], ["number", "Number"]];

/** F2: the job editor, for new and existing postings. */
export async function JobEditor({ company, job }: { company: CompanyDoc; job?: J }) {
  const j = job ?? {};
  const [from, to] = (j.salaryRange ?? "").match(/[\d,]+/g)?.map((x) => x.replace(/,/g, "")) ?? [];
  const managers = await Employee.find({ companyId: company._id, status: { $ne: "exited" }, staffType: { $nin: ["intern", "nysc", "casual"] } }).select("name").sort({ name: 1 }).lean();
  const depts = company.departments?.length ? company.departments : ["Operations", "Sales", "Finance"];
  const locs = company.locations?.length ? company.locations : ["Lagos HQ"];
  const qs = [...(j.questions ?? []), { text: "", kind: "text" }, { text: "", kind: "text" }].slice(0, Math.max(3, (j.questions?.length ?? 0) + 1));
  const site = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002";
  return (
    <form action={saveJob} className="flex flex-col gap-5">
      {j._id ? <input type="hidden" name="id" value={String(j._id)} /> : null}
      <PageHead
        title={j.title || "New job"}
        sub={j._id ? `Editing job${j.updatedAt ? ` · last saved ${ago(j.updatedAt)}` : ""}` : "Fill in the details, then save a draft or publish"}
        crumbs={[{ label: "Hiring" }, { label: "Job postings", href: "/hiring/jobs" }]}
        actions={<>{j._id && j.status === "open" ? <a href={`${site}/${company.slug}/careers`} target="_blank" rel="noreferrer" className="btn bs"><ExternalLink size={16} aria-hidden />Preview</a> : null}<Submit variant="s" name="intent" value="draft" icon={<Save size={16} aria-hidden />}>Save draft</Submit><Submit name="intent" value="publish" icon={<Send size={16} aria-hidden />} pending="Publishing…">Publish</Submit></>}
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Role details">
            <div className="flex flex-col gap-4">
              <div className="field"><label htmlFor="title">Job title</label><input id="title" name="title" required maxLength={120} className="inp" defaultValue={j.title} placeholder="e.g. Sales Executive — Lagos" /></div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="field"><label htmlFor="department">Department</label><select id="department" name="department" className="inp" defaultValue={j.department || depts[0]}>{[...new Set([...depts, j.department ?? ""].filter(Boolean))].map((d) => <option key={d}>{d}</option>)}</select></div>
                <div className="field"><label htmlFor="location">Location</label><select id="location" name="location" className="inp" defaultValue={j.location || locs[0]}>{[...new Set([...locs, j.location ?? ""].filter(Boolean))].map((d) => <option key={d}>{d}</option>)}</select></div>
                <div className="field"><label htmlFor="staffType">Staff type</label><select id="staffType" name="staffType" className="inp" defaultValue={j.staffType ?? "full_time"}>{STAFF_TYPES.map((t) => <option key={t} value={t}>{staffLabel(t)}</option>)}</select></div>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="field"><label htmlFor="places">Openings</label><input id="places" name="places" type="number" min={1} max={200} className="inp" defaultValue={j.places ?? 1} /></div>
                <div className="field"><label htmlFor="closesAt">Closing date</label><input id="closesAt" name="closesAt" type="date" className="inp" defaultValue={j.closesAt ? new Date(j.closesAt).toISOString().slice(0, 10) : ""} /></div>
                <div className="field"><label htmlFor="payFrom">Pay from (₦ / month)</label><input id="payFrom" name="payFrom" inputMode="numeric" className="inp" defaultValue={from ? Number(from).toLocaleString("en-NG") : ""} /></div>
                <div className="field"><label htmlFor="payTo">Pay to (₦ / month)</label><input id="payTo" name="payTo" inputMode="numeric" className="inp" defaultValue={to ? Number(to).toLocaleString("en-NG") : ""} /></div>
              </div>
            </div>
          </Card>
          <Card title="Description">
            <div className="flex flex-col gap-4">
              <div className="field"><label htmlFor="description">About the role</label><textarea id="description" name="description" rows={6} className="inp" defaultValue={j.description ?? ""} placeholder="What the person will do, who they work with, and why it matters" /></div>
              <div className="field"><label htmlFor="requirements">What you need</label><textarea id="requirements" name="requirements" rows={5} className="inp" defaultValue={(j.requirements ?? []).join("\n")} placeholder={"One per line, e.g.\n3+ years in FMCG sales\nOwn a smartphone"} /><span className="hint">One requirement per line</span></div>
            </div>
          </Card>
          <Card title="Screening questions" sub="Asked on the application form">
            <ul className="flex flex-col gap-2.5">
              {qs.map((q, i) => (
                <li key={i} className="grid gap-2 sm:grid-cols-[1fr_160px]">
                  <label><span className="sr-only">Question {i + 1}</span><input name="q" className="inp" defaultValue={q.text ?? ""} placeholder={i === 0 ? "e.g. Do you live in Lagos or can you relocate?" : "Another question (optional)"} /></label>
                  <label><span className="sr-only">Answer type for question {i + 1}</span><select name="qkind" className="inp" defaultValue={q.kind ?? "text"}>{QKIND.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Where to post">
            <ul className="list text-[14px]">
              <li className="justify-between"><span><b className="block">{company.name} careers page</b><span className="text-[12.5px] text-muted">{site.replace(/^https?:\/\//, "")}/{company.slug}/careers</span></span><span className="bdg b-teal">On</span></li>
              <li className="justify-between"><label className="flex w-full items-center justify-between gap-3"><span><b className="block">Internal only first</b><span className="text-[12.5px] text-muted">Show to current staff before the public</span></span><input type="checkbox" name="internalFirst" defaultChecked={!!j.internalFirst} className="size-4 accent-teal" /></label></li>
              <li className="justify-between text-muted"><span><b className="block text-ink">LinkedIn and Jobberman</b><span className="text-[12.5px]">Needs the job boards integration</span></span></li>
            </ul>
          </Card>
          <Card title="Hiring team">
            <div className="field"><label htmlFor="hiringManagerId">Hiring manager</label><select id="hiringManagerId" name="hiringManagerId" className="inp" defaultValue={j.hiringManagerId ? String(j.hiringManagerId) : ""}><option value="">Choose a manager</option>{managers.map((m) => <option key={String(m._id)} value={String(m._id)}>{m.name}</option>)}</select><span className="hint">New hires report to this person. Interview panels are chosen when you book interviews.</span></div>
          </Card>
        </div>
      </div>
    </form>
  );
}
