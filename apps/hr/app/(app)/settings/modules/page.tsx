import type { Metadata } from "next";
import { Card, Note, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { saveModules } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Modules" };

const LIST: Array<[string, string, string]> = [
  ["hiring", "Recruitment and careers page", "Job postings, pipeline, interviews, offers, public careers page"],
  ["interns", "Programmes", "Interns, SIWES students, graduate trainees and NYSC: applications, rotations, logbooks"],
  ["leave", "Leave management", "Requests, approvals, balances, team calendar"],
  ["attendance", "Time and attendance", "Clock in and out, timesheets, attendance reports"],
  ["payroll", "Payroll", "Salary structures, PAYE, pension, NHF, payslips, bank files"],
  ["performance", "Performance", "Review cycles, goals and feedback"],
  ["training", "Training and certificates", "Catalogue, enrolments, certificates and public verification"],
  ["projects", "Projects", "Team assignments and allocation"],
  ["messages", "Messages", "Direct and team messages"],
  ["meetings", "Meeting rooms", "Room bookings"],
  ["reports", "Analytics and reports", "Workforce dashboards and exports"],
  ["coop", "Cooperative", "Staff cooperative savings (Glomac only)"],
];

/** L10: switch parts of the app on or off. */
export default async function ModulesPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const on = new Set(ctx.company.modules ?? []);
  const list = LIST.filter(([k]) => k !== "coop" || ctx.company.isGlomac);
  return (
    <form action={saveModules} className="flex flex-col gap-5">
      <input type="hidden" name="m" value="people" />
      <PageHead title="Modules" sub="Switch on only what you use; the menu updates for everyone" crumbs={[{ label: "Settings" }]} actions={<Submit>Save changes</Submit>} />
      <Note tone="navy">Employee records, self-service, announcements and notifications are always on.</Note>
      <Card pad={false}>
        <ul className="list gap-0!">
          {list.map(([k, t, d]) => (
            <li key={k} className="px-5! py-4!">
              <label className="flex w-full cursor-pointer items-center gap-4">
                <span className="min-w-0 flex-1"><b className="block text-[14.5px]">{t}</b><span className="text-[13px] text-muted">{d}</span></span>
                <input type="checkbox" role="switch" name="m" value={k} defaultChecked={on.has(k)} className="peer sr-only" />
                <span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-[#cfd5de] transition peer-checked:bg-teal peer-focus-visible:ring-2 peer-focus-visible:ring-teal peer-focus-visible:ring-offset-2 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
              </label>
            </li>
          ))}
        </ul>
      </Card>
    </form>
  );
}
