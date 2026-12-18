// apps/hr/lib/nav.ts
import type { Role } from "@workforce/db";

/** Icon names map to lucide-react icons in components/shell/icons.tsx. */
export type NavItem = { label: string; href: string; icon: string; count?: "approvals" | "messages" | "tasks" | "notifications"; module?: string };
export type NavGroup = { label: string; items: NavItem[] };

const HR: NavGroup[] = [
  { label: "Workspace", items: [
    { label: "Dashboard", href: "/dashboard", icon: "home" },
    { label: "Approvals", href: "/approvals", icon: "inbox", count: "approvals" },
    { label: "Messages", href: "/messages", icon: "message", count: "messages", module: "messages" },
    { label: "Meeting rooms", href: "/rooms", icon: "video", module: "meetings" },
    { label: "Announcements", href: "/announcements", icon: "mail" },
  ] },
  { label: "People", items: [
    { label: "Employees", href: "/people", icon: "users" },
    { label: "Org chart", href: "/org-chart", icon: "layers" },
    { label: "Onboarding", href: "/onboarding", icon: "check" },
    { label: "Interns & trainees", href: "/interns", icon: "graduation", module: "interns" },
  ] },
  { label: "Hiring", items: [
    { label: "Job postings", href: "/hiring/jobs", icon: "briefcase", module: "hiring" },
    { label: "Hiring pipeline", href: "/hiring/pipeline", icon: "pipeline", module: "hiring" },
    { label: "Interviews", href: "/hiring/interviews", icon: "calendar", module: "hiring" },
    { label: "Offer letters", href: "/hiring/offers", icon: "file", module: "hiring" },
  ] },
  { label: "Time & pay", items: [
    { label: "Leave & attendance", href: "/leave", icon: "clock", module: "leave" },
    { label: "Timesheets", href: "/timesheets", icon: "clipboard", module: "attendance" },
    { label: "Payroll", href: "/payroll", icon: "card", module: "payroll" },
  ] },
  { label: "Growth", items: [
    { label: "Performance", href: "/performance", icon: "star", module: "performance" },
    { label: "Goals", href: "/goals", icon: "trend", module: "performance" },
    { label: "Training", href: "/training", icon: "book", module: "training" },
    { label: "Certificates", href: "/certificates", icon: "award", module: "training" },
  ] },
  { label: "Company", items: [
    { label: "Projects", href: "/projects", icon: "layers", module: "projects" },
    { label: "Analytics", href: "/analytics", icon: "chart", module: "reports" },
    { label: "Reports", href: "/reports", icon: "file", module: "reports" },
    { label: "Plan & billing", href: "/settings/billing", icon: "card" },
    { label: "Settings", href: "/settings/company", icon: "settings" },
  ] },
];

const MANAGER: NavGroup[] = [
  { label: "Workspace", items: [
    { label: "My team", href: "/dashboard", icon: "users" },
    { label: "Approvals", href: "/approvals", icon: "inbox", count: "approvals" },
    { label: "Messages", href: "/messages", icon: "message", count: "messages", module: "messages" },
    { label: "Meeting rooms", href: "/rooms", icon: "video", module: "meetings" },
  ] },
  { label: "Team", items: [
    { label: "Team calendar", href: "/leave/calendar", icon: "calendar", module: "leave" },
    { label: "Reviews", href: "/performance", icon: "star", module: "performance" },
    { label: "Interns I mentor", href: "/interns", icon: "graduation", module: "interns" },
    { label: "Interviews", href: "/hiring/interviews", icon: "briefcase", module: "hiring" },
  ] },
  { label: "Me", items: [
    { label: "My leave", href: "/me/leave", icon: "clock", module: "leave" },
    { label: "My pay", href: "/me/pay", icon: "card", module: "payroll" },
    { label: "My profile", href: "/me/profile", icon: "user" },
  ] },
];

const AUDITOR: NavGroup[] = [
  { label: "Read-only access", items: [
    { label: "Dashboard", href: "/dashboard", icon: "home" },
    { label: "Employees", href: "/people", icon: "users" },
    { label: "Payroll", href: "/payroll", icon: "card", module: "payroll" },
    { label: "Approvals", href: "/approvals", icon: "inbox" },
    { label: "Reports", href: "/reports", icon: "file", module: "reports" },
    { label: "Audit log", href: "/settings/audit", icon: "shield" },
  ] },
];

const STAFF: NavGroup[] = [
  { label: "Me", items: [
    { label: "Home", href: "/me", icon: "home" },
    { label: "My leave", href: "/me/leave", icon: "clock", module: "leave" },
    { label: "My pay", href: "/me/pay", icon: "card", module: "payroll" },
    { label: "My reviews", href: "/me/reviews", icon: "star", module: "performance" },
    { label: "My training", href: "/me/training", icon: "book", module: "training" },
    { label: "My documents", href: "/me/documents", icon: "file" },
    { label: "My tasks", href: "/me/tasks", icon: "check", count: "tasks" },
    { label: "Notifications", href: "/notifications", icon: "bell", count: "notifications" },
  ] },
  { label: "Company", items: [
    { label: "Messages", href: "/messages", icon: "message", count: "messages", module: "messages" },
    { label: "Meeting rooms", href: "/rooms", icon: "video", module: "meetings" },
    { label: "Org chart", href: "/org-chart", icon: "layers" },
    { label: "Announcements", href: "/announcements", icon: "mail" },
    { label: "My profile", href: "/me/profile", icon: "user" },
  ] },
];

const INTERN: NavGroup[] = [
  { label: "Me", items: [
    { label: "Home", href: "/me", icon: "home" },
    { label: "My logbook", href: "/me/logbook", icon: "clipboard" },
    { label: "My leave", href: "/me/leave", icon: "clock", module: "leave" },
    { label: "My stipend", href: "/me/pay", icon: "card", module: "payroll" },
    { label: "My training", href: "/me/training", icon: "book", module: "training" },
    { label: "My documents", href: "/me/documents", icon: "file" },
    { label: "Notifications", href: "/notifications", icon: "bell", count: "notifications" },
  ] },
  { label: "Company", items: [
    { label: "Messages", href: "/messages", icon: "message", module: "messages" },
    { label: "Meeting rooms", href: "/rooms", icon: "video", module: "meetings" },
    { label: "Announcements", href: "/announcements", icon: "mail" },
    { label: "My profile", href: "/me/profile", icon: "user" },
  ] },
];

/** Finance Officer: their own Me pages, plus payroll (they confirm the Finance check). */
const FINANCE: NavGroup = { label: "Finance", items: [
  { label: "Approvals", href: "/approvals", icon: "inbox", count: "approvals" },
  { label: "Payroll", href: "/payroll", icon: "card", module: "payroll" },
] };

const COOP_ME: NavItem = { label: "Cooperative", href: "/coop", icon: "piggy", module: "coop" };
const COOP_HR: NavItem = { label: "Cooperative members", href: "/coop/members", icon: "piggy", module: "coop" };

export function navFor(role: Role, modules: string[]): NavGroup[] {
  const base = role === "owner" || role === "hr" ? HR : role === "manager" ? MANAGER : role === "auditor" ? AUDITOR : role === "intern" ? INTERN : STAFF;
  const groups = [...(role === "finance" ? [FINANCE] : []), ...base].map((g) => ({ ...g, items: [...g.items] }));
  if (modules.includes("coop")) {
    if (role === "owner" || role === "hr") groups.find((g) => g.label === "People")?.items.push(COOP_HR);
    if (role === "employee" || role === "manager" || role === "finance") groups.find((g) => g.label === "Me")?.items.push(COOP_ME);
  }
  return groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.module || modules.includes(i.module)) })).filter((g) => g.items.length);
}

/** Bottom tabs on phones (design M21, M3). */
export function tabsFor(role: Role): NavItem[] {
  if (role === "owner" || role === "hr") return [
    { label: "Home", href: "/dashboard", icon: "home" },
    { label: "People", href: "/people", icon: "users" },
    { label: "Approvals", href: "/approvals", icon: "inbox" },
    { label: "Hiring", href: "/hiring/jobs", icon: "briefcase" },
    { label: "Me", href: "/me/profile", icon: "user" },
  ];
  if (role === "manager") return [
    { label: "Team", href: "/dashboard", icon: "users" },
    { label: "Approvals", href: "/approvals", icon: "inbox" },
    { label: "Calendar", href: "/leave/calendar", icon: "calendar" },
    { label: "Me", href: "/me/profile", icon: "user" },
  ];
  if (role === "auditor") return [
    { label: "Home", href: "/dashboard", icon: "home" },
    { label: "People", href: "/people", icon: "users" },
    { label: "Payroll", href: "/payroll", icon: "card" },
    { label: "Reports", href: "/reports", icon: "file" },
  ];
  if (role === "intern") return [
    { label: "Home", href: "/me", icon: "home" },
    { label: "Logbook", href: "/me/logbook", icon: "clipboard" },
    { label: "Leave", href: "/me/leave", icon: "clock" },
    { label: "Me", href: "/me/profile", icon: "user" },
  ];
  return [
    { label: "Home", href: "/me", icon: "home" },
    { label: "Leave", href: "/me/leave", icon: "clock" },
    { label: "Pay", href: "/me/pay", icon: "card" },
    { label: "Me", href: "/me/profile", icon: "user" },
  ];
}
