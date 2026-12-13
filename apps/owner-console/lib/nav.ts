// apps/owner-console/lib/nav.ts
import type { Area } from "./session";

export type NavItem = { label: string; href: string; icon: string; area: Area; count?: "invoices" | "support" };
export type NavGroup = { label: string; items: NavItem[] };

const GROUPS: NavGroup[] = [
  { label: "Business", items: [
    { label: "Overview", href: "/overview", icon: "home", area: "overview" },
    { label: "Client companies", href: "/companies", icon: "building", area: "companies" },
    { label: "Invoices and payments", href: "/invoices", icon: "receipt", area: "invoices", count: "invoices" },
    { label: "Plans and pricing", href: "/plans", icon: "layers", area: "plans" },
  ] },
  { label: "Platform", items: [
    { label: "Licences", href: "/licences", icon: "key", area: "licences" },
    { label: "Usage", href: "/usage", icon: "chart", area: "usage" },
    { label: "Support inbox", href: "/support", icon: "mail", area: "support", count: "support" },
  ] },
  { label: "Glomac", items: [
    { label: "Emails", href: "/emails", icon: "send", area: "settings" },
    { label: "Owner settings", href: "/settings", icon: "settings", area: "settings" },
  ] },
];

/** The menu, showing only what this person's role may open. */
export function navFor(can: (a: Area) => boolean): NavGroup[] {
  return GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => can(i.area)) })).filter((g) => g.items.length);
}
