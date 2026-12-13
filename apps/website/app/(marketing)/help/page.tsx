// apps/website/app/(marketing)/help/page.tsx
import type { Metadata } from "next";
import { BookOpen, CalendarDays, CreditCard, GraduationCap, ShieldCheck, Wallet, type LucideIcon } from "lucide-react";
import { ButtonLink, PageHero, Wrap } from "@/components/ui";
import { HelpSearch } from "./search";

export const metadata: Metadata = { title: "Help centre" };

export type Topic = { id: string; title: string; Icon: LucideIcon; faqs: Array<[string, string]> };

const TOPICS: Topic[] = [
  { id: "getting-started", title: "Getting started", Icon: BookOpen, faqs: [
    ["How do I set up my company?", "Sign up, then follow the six-step setup: company, branding, structure, staff types, modules and your account. It takes about six minutes."],
    ["How do I bring in my existing staff?", "Use Bulk import under Employees. Download our Excel template, fill it in and upload it. We check every row before importing."],
    ["How do staff sign in?", "With a work email and password, a phone number and one-time code, Google or Microsoft sign-in, or a shared kiosk."],
  ] },
  { id: "leave", title: "Leave", Icon: CalendarDays, faqs: [
    ["How do leave approvals work?", "Requests follow your approval chain — usually line manager then HR. Everyone is notified in the app and by email."],
    ["Where do I set public holidays?", "Settings → Leave policies. Add movable holidays when the government announces them."],
  ] },
  { id: "payroll", title: "Payroll", Icon: Wallet, faqs: [
    ["How is PAYE calculated?", "On the 2026 bands under the Nigeria Tax Act 2025, after pension, NHF and rent relief."],
    ["Who approves payroll?", "By default HR, then Finance, then the owner. You can change the chain in Settings."],
  ] },
  { id: "programmes", title: "Programmes", Icon: GraduationCap, faqs: [
    ["How do university supervisors sign logbooks?", "They get a secure link that shows only their own students, and sign each week from a phone or tablet."],
  ] },
  { id: "billing", title: "Billing", Icon: CreditCard, faqs: [
    ["How is our price worked out?", "By company size. Interns, NYSC, apprentices and casual workers count as half a seat."],
    ["What happens if we pay late?", "After 30 days overdue the workspace becomes read-only until the invoice is paid."],
  ] },
  { id: "security", title: "Security", Icon: ShieldCheck, faqs: [
    ["Can your support team see our data?", "Only if your admin grants time-limited access, and every action is logged."],
  ] },
];

export default function Help() {
  return (
    <>
      <PageHero center eyebrow="Help centre" title="How can we help?" />
      <section className="py-10 sm:py-14 lg:pb-22">
        <Wrap>
          <HelpSearch topics={TOPICS.map(({ id, title, faqs }) => ({ id, title, faqs }))} />
          <div className="mt-12 flex flex-col gap-4 rounded-3xl bg-surface p-7 sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <div><h3 className="font-display text-2xl font-extrabold">Still stuck?</h3><p className="mt-1 text-muted">Our Lagos team answers within one working day.</p></div>
            <ButtonLink href="/contact?topic=support">Contact support</ButtonLink>
          </div>
        </Wrap>
      </section>
    </>
  );
}
