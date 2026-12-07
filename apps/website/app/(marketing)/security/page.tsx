import type { Metadata } from "next";
import { Database, EyeOff, FileCheck2, KeyRound, Lock, ScrollText, Server, Users, type LucideIcon } from "lucide-react";
import { ButtonLink, PageHero, Wrap } from "@/components/ui";

export const metadata: Metadata = { title: "Security and data protection" };

const POINTS: Array<[string, string, LucideIcon]> = [
  ["Your data stays yours", "Each company has its own private workspace. We never sell or share your data, and you can export everything at any time.", Lock],
  ["Glomac can’t look without permission", "Our support team sees your data only when your admin grants time-limited access. Every action goes in your audit log.", EyeOff],
  ["Right people, right access", "Ten roles, from employee to owner, auditor and university supervisor. Salaries are hidden from managers unless you choose otherwise.", Users],
  ["Approvals and audit trail", "Leave, offers, salary changes, payroll and bank detail changes follow your approval chain, with who, what and when recorded.", ScrollText],
  ["Sign-in protection", "Two-factor sign-in, Google or Microsoft single sign-on, automatic sign-out and phone-code sign-in for staff without email.", KeyRound],
  ["Nigeria Data Protection Act", "A data processing agreement with every customer, data minimisation, and a set retention period after an account ends.", FileCheck2],
  ["Backups and availability", "Encrypted backups every day, monitoring, and a status page for any incident.", Database],
  ["Hosted or self-hosted", "Use our cloud, or on Enterprise run it on your own servers with a licence key.", Server],
];

export default function Security() {
  return (
    <>
      <PageHero eyebrow="Security and data protection" title="Your staff’s data is sensitive. Here is how we protect it." lead="Built for Nigerian companies and the Nigeria Data Protection Act from day one." />
      <section className="py-12 sm:py-16">
        <Wrap>
          <ul className="grid gap-x-12 gap-y-9 md:grid-cols-2">
            {POINTS.map(([title, text, Icon]) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal"><Icon size={22} aria-hidden /></span>
                <div><h3 className="text-[17px] font-bold">{title}</h3><p className="mt-1.5 leading-relaxed text-muted">{text}</p></div>
              </li>
            ))}
          </ul>
        </Wrap>
      </section>
      <section className="pb-16 sm:pb-20 lg:pb-[88px]">
        <Wrap>
          <div className="flex flex-col gap-5 rounded-3xl bg-surface p-7 sm:p-10 md:flex-row md:items-center md:justify-between">
            <div><h3 className="font-display text-2xl font-extrabold">Need our security pack or DPA?</h3><p className="mt-1 text-muted">For your IT, legal or audit team.</p></div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/dpa" variant="secondary">Read the DPA</ButtonLink>
              <ButtonLink href="/contact?topic=security">Request security pack</ButtonLink>
            </div>
          </div>
        </Wrap>
      </section>
    </>
  );
}
