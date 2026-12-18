// apps/hr/app/(app)/settings/nav.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";

export const SETTINGS = [
  ["company", "Company & branding"], ["org", "Departments & locations"], ["staff-types", "Staff types"], ["approval-chains", "Approval steps"],
  ["leave", "Leave policies"], ["reviews", "Review templates"], ["certificates", "Certificate templates"], ["checklists", "Checklist templates"],
  ["salary", "Salary structures"], ["users", "Users & roles"], ["modules", "Modules"], ["integrations", "Integrations"],
  ["security", "Security & sign-in"], ["emails", "Email templates"], ["audit", "Audit log"], ["billing", "Plan & billing"], ["support", "Glomac support"],
] as const;

/** The settings menu: a list on laptops, a scrolling row on phones. */
export function SettingsNav({ only }: { only?: string[] }) {
  const path = usePathname();
  const items = SETTINGS.filter(([k]) => !only || only.includes(k));
  return (
    <nav aria-label="Settings" className="no-print -mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
      <ul className="flex gap-1.5 lg:flex-col lg:gap-0.5">
        {items.map(([k, label]) => {
          const on = path === `/settings/${k}` || path.startsWith(`/settings/${k}/`);
          return <li key={k}><Link href={`/settings/${k}`} aria-current={on ? "page" : undefined} className={cn("block rounded-lg px-3 py-2 text-[13.5px] whitespace-nowrap no-underline", on ? "bg-navy font-semibold text-white" : "text-[#3a4456] hover:bg-white max-lg:border max-lg:border-line max-lg:bg-white")}>{label}</Link></li>;
        })}
      </ul>
    </nav>
  );
}
