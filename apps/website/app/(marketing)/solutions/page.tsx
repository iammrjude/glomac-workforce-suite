// apps/website/app/(marketing)/solutions/page.tsx
import type { Metadata } from "next";
import { Building2, Factory, GraduationCap, HardHat, Landmark, School, ShoppingBag, Stethoscope, type LucideIcon } from "lucide-react";
import { ButtonLink, PageHero, Wrap } from "@/components/ui";

export const metadata: Metadata = { title: "Solutions" };

const INDUSTRIES: Array<{ title: string; text: string; Icon: LucideIcon; tone: string }> = [
  { title: "Construction and engineering", text: "Site kiosks for daily-paid crews, HSE training records, casual pay by the day, and IT students on site with signed logbooks.", Icon: HardHat, tone: "bg-gold-50 text-gold-800" },
  { title: "Banks and financial services", text: "Clear approval steps, auditor access, a separate Finance Officer for payroll, and strict salary visibility.", Icon: Landmark, tone: "bg-navy-50 text-navy-700" },
  { title: "Schools", text: "Teaching and support staff, term-time contracts, NYSC corps members and leave around the school calendar.", Icon: School, tone: "bg-teal-50 text-teal" },
  { title: "Hospitals and clinics", text: "Shift staff, professional licence expiry reminders, mandatory training and multiple branches.", Icon: Stethoscope, tone: "bg-coral-50 text-[#a23f22]" },
  { title: "Manufacturing and FMCG", text: "Factory clock-in, overtime, apprentices, and large casual workforces that count as half.", Icon: Factory, tone: "bg-green-50 text-green-700" },
  { title: "Graduate programmes", text: "Internship and graduate trainee cohorts, university supervisors, certificates and conversion tracking.", Icon: GraduationCap, tone: "bg-[#efe9f6] text-[#5b3f86]" },
  { title: "Professional services", text: "Billable project allocation, performance reviews and consultants on withholding tax.", Icon: Building2, tone: "bg-[#e4eef7] text-[#24527a]" },
  { title: "Retail and hospitality", text: "Many locations, part-time and hourly staff, and payslips on staff phones.", Icon: ShoppingBag, tone: "bg-[#f3eee6] text-[#6b5430]" },
];

export default function Solutions() {
  return (
    <>
      <PageHero center eyebrow="Solutions" title="The same product, set up the way your industry works" lead="Choose your staff types, approval chains and modules — Workforce Suite fits a building site, a bank or a school." />
      <section className="py-12 sm:py-16">
        <Wrap>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {INDUSTRIES.map(({ title, text, Icon, tone }) => (
              <li key={title} className="flex flex-col gap-3 rounded-[14px] border border-line bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,.04)]">
                <span className={`grid size-12 place-items-center rounded-xl ${tone}`}><Icon size={22} aria-hidden /></span>
                <h3 className="text-[17px] font-bold">{title}</h3>
                <p className="leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </Wrap>
      </section>
      <section className="pb-16 sm:pb-20 lg:pb-22">
        <Wrap>
          <div className="flex flex-col gap-6 rounded-3xl bg-navy p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:p-12">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white sm:text-[30px]">Not sure how it fits your company?</h2>
              <p className="mt-2 text-[#c9d2e3]">We’ll show you with your own staff types in a 30-minute call.</p>
            </div>
            <ButtonLink href="/contact" variant="gold" size="lg">Book a demo</ButtonLink>
          </div>
        </Wrap>
      </section>
    </>
  );
}
