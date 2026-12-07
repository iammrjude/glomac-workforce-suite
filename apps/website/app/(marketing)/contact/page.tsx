import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Briefcase, Camera, Globe, LifeBuoy, Mail, MapPin, MessageSquare, Phone, Users, Video } from "lucide-react";
import { slotLabel } from "@/lib/db";
import { CONTACT } from "@/lib/site";
import { Card, PageHero, Wrap } from "@/components/ui";
import { DemoForm } from "./form";

export const metadata: Metadata = { title: "Book a demo" };

/** The next four working-day slots, alternating morning and afternoon (Lagos time). */
async function Form({ searchParams }: { searchParams: PageProps<"/contact">["searchParams"] }) {
  await connection();
  const topic = (await searchParams).topic;
  const slots: Array<[string, string]> = [];
  const day = new Date();
  const hours = [10, 14, 11, 15];
  while (slots.length < 4) {
    day.setUTCDate(day.getUTCDate() + 1);
    const wd = day.getUTCDay();
    if (wd === 0 || wd === 6) continue;
    const h = hours[slots.length]!;
    const d = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h - 1, 0)); // Lagos is UTC+1
    slots.push([d.toISOString(), slotLabel(d)]);
  }
  return <DemoForm slots={slots} topic={typeof topic === "string" ? topic : undefined} />;
}

const SOCIAL = [["Instagram", Camera], ["LinkedIn", Briefcase], ["X (Twitter)", MessageSquare], ["Facebook", Users], ["YouTube", Video]] as const;

export default function Contact({ searchParams }: PageProps<"/contact">) {
  const rows = [
    ["Sales", CONTACT.email, Mail],
    ["Support", "support@glomac.example", LifeBuoy],
    ["Phone and WhatsApp", CONTACT.phone, Phone],
    ["Website", CONTACT.website, Globe],
    ["Office", "Lagos, Nigeria · address to be added", MapPin],
  ] as const;
  return (
    <>
      <PageHero eyebrow="Book a demo" title="See it with your own company’s setup" lead="A 30-minute call. We’ll show payroll, leave and hiring using staff types like yours, and answer your questions." />
      <section className="py-12 sm:py-16 lg:pb-22">
        <Wrap className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-12">
          <div className="flex flex-col gap-6">
            <ul className="flex flex-col gap-5">
              {rows.map(([label, value, Icon]) => (
                <li key={label} className="flex items-start gap-3.5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal"><Icon size={20} aria-hidden /></span>
                  <div><p className="text-[13px] text-muted">{label}</p><p className="font-semibold text-ink">{value}</p></div>
                </li>
              ))}
            </ul>
            <div>
              <p className="text-[13px] text-muted">Follow Glomac</p>
              <ul className="mt-2 flex flex-wrap gap-2.5">
                {SOCIAL.map(([label, Icon]) => <li key={label}><a href="#" aria-label={`Glomac on ${label}`} title={label} className="grid size-11 place-items-center rounded-full border border-line bg-white text-navy hover:border-navy"><Icon size={18} aria-hidden /></a></li>)}
              </ul>
            </div>
          </div>
          <Card className="sm:p-8">
            <Suspense fallback={<p className="text-muted">Loading available times…</p>}>
              <Form searchParams={searchParams} />
            </Suspense>
          </Card>
        </Wrap>
      </section>
    </>
  );
}
