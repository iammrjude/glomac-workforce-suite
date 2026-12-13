// apps/website/app/(marketing)/features/page.tsx
import type { Metadata } from "next";
import { Briefcase, CalendarDays, Download, GraduationCap, Palette, ShieldCheck, Smartphone, Wallet, type LucideIcon } from "lucide-react";
import { CheckList, Eyebrow, H2, PageHero, Wrap, cn } from "@/components/ui";

export const metadata: Metadata = { title: "Features" };

const SECTIONS: Array<{ id: string; eyebrow: string; title: string; items: string[]; Icon: LucideIcon; tone: string }> = [
  { id: "payroll", eyebrow: "Payroll", title: "Pay everyone correctly, every month", Icon: Wallet, tone: "bg-gold-50 text-gold-800",
    items: ["PAYE on the 2026 bands, with rent relief", "Pension 8% / 10%, NHF 2.5%, NSITF and ITF 1%", "5% WHT for consultants, no tax for low stipends", "Approval chain: HR, Finance, then owner", "Bank file, payslips by email and app, remittance reports"] },
  { id: "hiring", eyebrow: "Hiring", title: "From job post to first day", Icon: Briefcase, tone: "bg-navy-50 text-navy-700",
    items: ["Careers page with your logo", "Pipeline from Applied to Hired", "Interview scorecards on a tablet or phone", "Offer letters with sign-off", "Onboarding checklist for new starters"] },
  { id: "interns", eyebrow: "Interns and NYSC", title: "Made for Nigeria’s training schemes", Icon: GraduationCap, tone: "bg-coral-50 text-[#a23f22]",
    items: ["SIWES cohorts, NYSC batches, graduate trainees", "Mentors and weekly logbooks", "Secure sign-off links for school supervisors", "Stipends paid with payroll", "Certificates on completion"] },
  { id: "leave", eyebrow: "Time and leave", title: "Know who is in, and who is away", Icon: CalendarDays, tone: "bg-green-50 text-green-700",
    items: ["Leave from the app, approved in two taps", "Kiosk clock-in with PIN and photo check", "Clock in by location on a phone", "Team calendar with clash warnings", "USSD for staff without smartphones"] },
];

const EXTRAS: Array<{ title: string; text: string; Icon: LucideIcon }> = [
  { title: "Your brand", text: "Your logo, name and colours on every screen and payslip.", Icon: Palette },
  { title: "Your data, protected", text: "Built to follow the Nigeria Data Protection Act.", Icon: ShieldCheck },
  { title: "Works on any phone", text: "Light app and email alerts.", Icon: Smartphone },
  { title: "Take it with you", text: "Export everything to Excel at any time.", Icon: Download },
];

export default function Features() {
  return (
    <>
      <PageHero center eyebrow="Features" title="Built around how Nigerian companies really work" lead="Every feature handles more than full-time staff — interns, NYSC members, casual workers and consultants are first-class." />
      <div id="workers" />
      {SECTIONS.map((s, i) => (
        <section key={s.id} id={s.id} className="py-10 sm:py-12">
          <Wrap className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
            <div aria-hidden className={cn("grid h-50 place-items-center rounded-3xl sm:h-70 lg:h-80", s.tone, i % 2 === 1 && "md:order-2")}>
              <s.Icon size={96} strokeWidth={1.4} />
            </div>
            <div className="flex flex-col gap-4">
              <Eyebrow>{s.eyebrow}</Eyebrow>
              <H2>{s.title}</H2>
              <CheckList items={s.items} />
            </div>
          </Wrap>
        </section>
      ))}
      <section id="mobile" className="pb-16 pt-10 sm:pb-20 lg:pb-22">
        <Wrap>
          <div className="grid gap-6 rounded-[14px] border border-line bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,.04)] sm:grid-cols-2 sm:p-8 lg:grid-cols-4">
            {EXTRAS.map(({ title, text, Icon }) => (
              <div key={title} className="flex flex-col gap-2.5">
                <span className="grid size-12 place-items-center rounded-xl bg-surface text-navy"><Icon size={22} aria-hidden /></span>
                <b className="text-ink">{title}</b>
                <p className="text-[13.5px] text-muted">{text}</p>
              </div>
            ))}
          </div>
        </Wrap>
      </section>
    </>
  );
}
