import type { Metadata } from "next";
import { Globe2, Smartphone, Users, type LucideIcon } from "lucide-react";
import { ButtonLink, Card, H2, PageHero, Wrap } from "@/components/ui";
import { CONTACT } from "@/lib/site";

export const metadata: Metadata = { title: "About Glomac" };

const VALUES: Array<[string, string, LucideIcon]> = [
  ["African workplaces first", "Naira pricing, local payroll rules, NYSC and IT/SIWES.", Globe2],
  ["Phone before laptop", "Most staff use a phone, so everything works on one — even by USSD.", Smartphone],
  ["Every kind of worker", "Not just full-time staff: interns, casuals and consultants too.", Users],
];

export default function About() {
  return (
    <>
      <PageHero eyebrow="About Glomac" title="Workforce Suite is built and owned by Glomac" lead="We started with a tool to run our own internship programme, and grew it into HR for every kind of worker." />
      <section className="py-12 sm:py-16 lg:py-[72px]">
        <Wrap className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-14">
          <div className="flex flex-col gap-5">
            <H2>Why we built it</H2>
            <p className="text-lg leading-relaxed text-[#3a4456]">Workforce Suite began as a way to run Glomac’s own internship programme: cohorts, supervisors, logbooks and certificates.</p>
            <p className="text-lg leading-relaxed text-[#3a4456]">It grew to cover every kind of worker, because the companies we spoke to were juggling spreadsheets, WhatsApp groups and paper leave forms for the same jobs.</p>
            <ul className="mt-4 grid gap-6 sm:grid-cols-3">
              {VALUES.map(([title, text, Icon]) => (
                <li key={title} className="flex flex-col gap-2.5">
                  <span className="grid size-12 place-items-center rounded-xl bg-gold-50 text-gold-800"><Icon size={22} aria-hidden /></span>
                  <h3 className="text-[17px] font-bold">{title}</h3>
                  <p className="leading-relaxed text-muted">{text}</p>
                </li>
              ))}
            </ul>
          </div>
          <Card className="self-start">
            <h2 className="text-lg font-bold">Company details</h2>
            <dl className="mt-4 grid gap-4">
              {[["Company", "Glomac"], ["RC number", "[TO BE ADDED]"], ["Address", "Lagos, Nigeria · [TO BE ADDED]"], ["Email", CONTACT.email], ["Phone", CONTACT.phone]].map(([k, v]) => (
                <div key={k}><dt className="text-[12.5px] text-muted">{k}</dt><dd className="font-semibold text-ink">{v}</dd></div>
              ))}
            </dl>
            <ButtonLink href="/contact" className="mt-6 w-full">Get in touch</ButtonLink>
          </Card>
        </Wrap>
      </section>
    </>
  );
}
