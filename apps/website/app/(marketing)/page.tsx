import Link from "next/link";
import { ArrowRight, Briefcase, CalendarDays, ChartColumn, Check, GraduationCap, House, Smartphone, Star, Users, Wallet, type LucideIcon } from "lucide-react";

const FEATURES: Array<{ title: string; text: string; Icon: LucideIcon; tone: string }> = [
  { title: "Every kind of worker", text: "Full-time, contract, interns, NYSC, apprentices, casuals and consultants — each with its own pay, tax and leave rules.", Icon: Users, tone: "bg-teal-50 text-teal" },
  { title: "Payroll that knows Nigeria", text: "PAYE on the 2026 bands, pension, NHF, NSITF, ITF and WHT worked out for you, with bank files and remittance reports.", Icon: Wallet, tone: "bg-gold-50 text-gold-800" },
  { title: "Hiring in one place", text: "A careers page, applicant tracking, interview scorecards and offer letters that need the right sign-off.", Icon: Briefcase, tone: "bg-navy-50 text-navy-700" },
  { title: "Leave and attendance", text: "Request leave from a phone, clock in at a kiosk or by location, and see who is away at a glance.", Icon: CalendarDays, tone: "bg-green-50 text-green-700" },
  { title: "Reviews and training", text: "Goals, self-reviews, manager reviews, courses and certificates anyone can check online.", Icon: Star, tone: "bg-[#efe9f6] text-[#5b3f86]" },
  { title: "Interns and SIWES logbooks", text: "Cohorts, mentors, weekly logbooks and sign-off links for university supervisors.", Icon: GraduationCap, tone: "bg-coral-50 text-[#a23f22]" },
];

const AUDIENCES: Array<{ title: string; text: string; Icon: LucideIcon }> = [
  { title: "Owners", text: "See cost, headcount and risk, and give final approval on pay and hires.", Icon: ChartColumn },
  { title: "HR teams", text: "Run hiring, records, leave, reviews and payroll without spreadsheets.", Icon: Users },
  { title: "Managers", text: "Approve requests and review your team from your phone.", Icon: Check },
  { title: "Staff", text: "Leave, payslips and training in a simple app — or by USSD.", Icon: Smartphone },
];

const STEPS = [
  { title: "Set up in a day", text: "Add your logo, import staff from Excel, choose your staff types." },
  { title: "Invite your people", text: "Staff get a text with a link; managers and HR get their own views." },
  { title: "Run your first payroll", text: "Check, approve and pay. Payslips go out automatically." },
];

const btn = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-semibold";

// A small picture of the HR app's dashboard. It is decorative, so screen readers skip it.
function ProductPreview() {
  const menu: Array<[string, LucideIcon]> = [["Dashboard", House], ["Employees", Users], ["Hiring", Briefcase], ["Leave", CalendarDays], ["Payroll", Wallet], ["Reviews", Star]];
  const kpis: Array<[string, string]> = [["Headcount", "34"], ["Open roles", "5"], ["Approvals", "7"]];
  const bars: Array<[string, number]> = [["Full-time", 100], ["Interns", 28], ["Contract", 22], ["NYSC", 11], ["Casual", 11]];
  return (
    <div aria-hidden className="flex overflow-hidden rounded-[18px] border border-line bg-white shadow-[0_30px_70px_rgba(20,33,61,.18)] sm:h-100">
      <div className="hidden w-37.5 shrink-0 flex-col gap-2 bg-navy px-2.5 py-4 sm:flex">
        <div className="flex items-center gap-2 px-1 pb-2">
          <span className="grid size-7 place-items-center rounded-lg bg-gold font-display text-[11px] font-extrabold text-navy">AN</span>
          <b className="text-xs text-white">Acme Nigeria</b>
        </div>
        {menu.map(([label, Icon], i) => (
          <div key={label} className={`flex items-center gap-2 rounded-[7px] px-2 py-1.75 text-xs ${i === 0 ? "bg-white/10 text-white" : "text-[#c9d2e3]"}`}><Icon size={14} />{label}</div>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 bg-surface p-4 sm:p-4.5">
        <b className="font-display text-base font-extrabold text-navy">Good morning, Funmilayo</b>
        <div className="grid grid-cols-3 gap-2">
          {kpis.map(([l, v]) => (
            <div key={l} className="rounded-[10px] border border-line bg-white p-2.5">
              <div className="text-[11px] text-muted">{l}</div>
              <b className="font-display text-xl font-extrabold text-navy">{v}</b>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2 rounded-[10px] border border-line bg-white p-3">
          <b className="text-xs">People by staff type</b>
          {bars.map(([l, w]) => (
            <div key={l} className="grid grid-cols-[78px_minmax(0,1fr)] items-center gap-2">
              <span className="text-[11px] text-muted">{l}</span>
              <div className="h-2.25 rounded-[3px] bg-[#f1f3f6]"><div className="h-full rounded-r-[3px] bg-teal-400" style={{ width: `${w}%` }} /></div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 rounded-[10px] border border-line bg-white p-3">
          <div><div className="text-[11px] text-muted">November payroll</div><b className="font-display text-base font-extrabold text-navy">₦14.91m net</b></div>
          <span className="whitespace-nowrap rounded-full bg-gold-50 px-2.5 py-0.75 text-xs font-semibold text-gold-800">Awaiting Finance</span>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="bg-surface pb-16 pt-12 sm:pb-20 sm:pt-16 lg:pb-22 lg:pt-18">
        <div className="mx-auto grid max-w-300 items-center gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
          <div className="flex flex-col gap-5 sm:gap-5.5">
            <span className="text-[13px] font-bold uppercase tracking-widest text-teal">HR and payroll for Nigerian businesses</span>
            <h1 className="font-display text-[36px] font-extrabold leading-[1.1] tracking-tight text-navy sm:text-[46px] lg:text-[54px] lg:leading-[1.08]">Look after your people. We&apos;ll handle the paperwork.</h1>
            <p className="text-base leading-relaxed text-[#3a4456] sm:text-lg">Hiring, staff records, leave, payroll, reviews, training and interns — in one place, with your company&apos;s own name and logo.</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/sign-up" className={`${btn} h-[52px] bg-teal px-6 text-base text-white hover:bg-teal-600`}>Start free <ArrowRight size={18} aria-hidden /></Link>
              <Link href="/contact?topic=demo" className={`${btn} h-13 border border-[#d5dae1] bg-white px-6 text-base text-ink hover:border-navy`}>Book a demo</Link>
            </div>
            <p className="text-[12.5px] text-muted">Free for up to 10 people. No card needed.</p>
          </div>
          <ProductPreview />
        </div>
      </section>

      {/* Features */}
      <section className="py-16 sm:py-20 lg:py-22">
        <div className="mx-auto flex max-w-300 flex-col gap-10 px-5 sm:px-8">
          <div className="max-w-160">
            <span className="text-[13px] font-bold uppercase tracking-widest text-teal">What you get</span>
            <h2 className="mt-2.5 font-display text-[28px] font-extrabold leading-[1.15] tracking-[-.02em] text-navy sm:text-[36px]">Everything HR does, in one calm place</h2>
          </div>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ title, text, Icon, tone }) => (
              <li key={title} className="flex flex-col gap-2.5 rounded-[14px] border border-line bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,.04)]">
                <span className={`grid size-12 place-items-center rounded-xl ${tone}`}><Icon size={22} aria-hidden /></span>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ul>
          <Link href="/features" className="self-start font-semibold text-teal hover:underline">See all features →</Link>
        </div>
      </section>

      {/* Who it is for */}
      <section className="bg-navy py-16 sm:py-20 lg:py-22">
        <div className="mx-auto grid max-w-300 items-center gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-14">
          <div>
            <span className="text-[13px] font-bold uppercase tracking-widest text-gold">Built for everyone at work</span>
            <h2 className="mt-2.5 font-display text-[28px] font-extrabold leading-[1.15] tracking-[-.02em] text-white sm:text-[36px]">One system, four ways in</h2>
            <p className="mt-3.5 text-[17px] leading-relaxed text-[#c9d2e3]">Each person sees only what they need, so owners don&apos;t drown in detail and staff don&apos;t see what isn&apos;t theirs.</p>
          </div>
          <ul className="grid gap-7 sm:grid-cols-2">
            {AUDIENCES.map(({ title, text, Icon }) => (
              <li key={title} className="flex gap-3.5">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold"><Icon size={22} aria-hidden /></span>
                <div>
                  <h3 className="text-[17px] font-bold text-white">{title}</h3>
                  <p className="mt-1 leading-relaxed text-[#c9d2e3]">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 sm:py-20 lg:py-22">
        <div className="mx-auto flex max-w-300 flex-col gap-10 px-5 sm:px-8">
          <h2 className="font-display text-[28px] font-extrabold leading-[1.15] tracking-[-.02em] text-navy sm:text-[36px]">Up and running this week</h2>
          <ol className="grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-2.5">
                <span className="grid size-10 place-items-center rounded-full bg-navy font-display text-[17px] font-extrabold text-gold" aria-hidden>{i + 1}</span>
                <h3 className="text-lg font-bold"><span className="sr-only">Step {i + 1}: </span>{s.title}</h3>
                <p className="leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pricing call to action */}
      <section className="pb-16 sm:pb-20 lg:pb-22">
        <div className="mx-auto max-w-300 px-5 sm:px-8">
          <div className="flex flex-col gap-6 rounded-3xl bg-teal-50 p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:p-12">
            <div>
              <h2 className="font-display text-2xl font-extrabold leading-tight tracking-[-.02em] text-navy sm:text-[30px]">Plans start free. Pay by company size, not per person.</h2>
              <p className="mt-2 text-base text-muted">Small teams from ₦50,000 a month. Interns and casual workers count as half.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/pricing" className={`${btn} h-12.5 border border-[#d5dae1] bg-white px-5.5 text-ink hover:border-navy`}>See pricing</Link>
              <Link href="/sign-up" className={`${btn} h-12.5 bg-teal px-5.5 text-white hover:bg-teal-600`}>Start free</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
