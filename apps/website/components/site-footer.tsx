// apps/website/components/site-footer.tsx
import Link from "next/link";
import { Briefcase, Camera, MessageSquare, Users, Video } from "lucide-react";
import { CONTACT } from "@/lib/site";

const SOCIAL = [
  { label: "Instagram", Icon: Camera, href: "#" },
  { label: "LinkedIn", Icon: Briefcase, href: "#" },
  { label: "X (Twitter)", Icon: MessageSquare, href: "#" },
  { label: "Facebook", Icon: Users, href: "#" },
  { label: "YouTube", Icon: Video, href: "#" },
];

const COLUMNS = [
  { title: "Product", links: [["Features", "/features"], ["Solutions", "/solutions"], ["Pricing", "/pricing"], ["On your phone", "/features#mobile"], ["Security", "/security"]] },
  { title: "Company", links: [["About Glomac", "/about"], ["Contact", "/contact"], ["Partners", "/contact?topic=partners"]] },
  { title: "Help", links: [["Help centre", "/help"], ["Book a demo", "/contact?topic=demo"], ["System status", "/help#status"]] },
  { title: "Legal", links: [["Terms", "/terms"], ["Privacy (NDPA)", "/privacy"], ["Data processing", "/dpa"]] },
] as const;

export function SiteFooter() {
  return (
    <footer className="bg-navy pb-8 pt-14 text-[#c9d2e3]">
      <div className="mx-auto flex max-w-300 flex-col gap-9 px-5 sm:px-8">
        <div className="flex flex-col gap-10 lg:flex-row lg:justify-between lg:gap-12">
          <div className="max-w-75">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9.5 place-items-center rounded-[10px] bg-gold font-display text-[15px] font-extrabold text-navy">WS</span>
              <b className="font-display text-[17px] font-extrabold text-white">Workforce Suite</b>
            </div>
            <p className="mt-3 text-sm leading-relaxed">HR, payroll and people software for Nigerian businesses. Made by Glomac in Lagos.</p>
            <ul className="mt-4 flex flex-wrap gap-2.5">
              {SOCIAL.map(({ label, Icon, href }) => (
                <li key={label}>
                  <a href={href} aria-label={`Glomac on ${label}`} title={label} className="grid size-10 place-items-center rounded-full border border-white/15 bg-white/8 text-white hover:bg-white/15"><Icon size={18} aria-hidden /></a>
                </li>
              ))}
            </ul>
            <p className="mt-3.5 text-[12.5px] leading-[1.7]">{CONTACT.website}<br />{CONTACT.email}<br />{CONTACT.phone}</p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLUMNS.map((col) => (
              <nav key={col.title} aria-label={col.title} className="flex flex-col gap-2.5">
                <b className="text-sm text-white">{col.title}</b>
                {col.links.map(([label, href]) => <Link key={label} href={href} className="text-sm hover:text-white">{label}</Link>)}
              </nav>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-3 border-t border-white/10 pt-5 text-[12.5px]">
          <span>© 2026 Glomac. RC number [TO BE ADDED]</span>
          <span>{CONTACT.email} · {CONTACT.phone}</span>
        </div>
      </div>
    </footer>
  );
}
