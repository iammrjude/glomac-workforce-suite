import "server-only";
import type { Types } from "mongoose";
import { Company, Invoice, isValidId, oid, Plan, platformSettings, seatsByCompany, User, type CompanyDoc } from "@workforce/db";

export const DAY = 864e5;
/** The time now. A function, so pages read it while rendering a request (not at build time). */
export const nowMs = () => Date.now();

export function idOrNull(id: string | undefined | null): Types.ObjectId | null {
  return id && isValidId(id) ? oid(id) : null;
}
/** First value of a search param. */
export const sp = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? "" : v ?? "");

export const naira = (n: number | null | undefined) => `₦${Math.round(n ?? 0).toLocaleString("en-NG")}`;
export const naira2 = (n: number | null | undefined) => `₦${(n ?? 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** ₦1.44m, ₦170k */
export function nairaShort(n: number): string {
  const a = Math.abs(n), s = n < 0 ? "-" : "";
  if (a >= 1e6) return `${s}₦${(a / 1e6).toFixed(2).replace(/\.?0+$/, "")}m`;
  if (a >= 1e3) return `${s}₦${Math.round(a / 1e3)}k`;
  return `${s}₦${Math.round(a)}`;
}
export const pct = (n: number) => `${Math.round(n)}%`;
export const gb = (mb: number) => (mb > 0 && mb < 102 ? "under 0.1 GB" : `${(mb / 1024).toFixed(1).replace(/\.0$/, "")} GB`);
export const seatText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Mar 2025" (three-letter months, as in the design) */
export function monthYear(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const [y, m] = new Date(d).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }).split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
}
const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "February 2026" */
export function monthYearLong(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const [y, m] = new Date(d).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }).split("-");
  return `${LONG_MONTHS[Number(m) - 1]} ${y}`;
}
export const PLAN_ORDER = ["enterprise", "large", "medium", "small", "free"];
export const workspaceHost = (slug: string) => `${slug}.workforcesuite.app`;
export const websiteUrl = () => (process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002").replace(/\/$/, "");
export const hrUrl = () => (process.env.NEXT_PUBLIC_HR_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const PLAN_TONE: Record<string, string> = { free: "gray", small: "teal", medium: "navy", large: "plum", enterprise: "gold" };
export const PLAN_COLOR: Record<string, string> = { enterprise: "#e9b949", large: "#3d5a80", medium: "#14213d", small: "#2a9d8f", free: "#c3cad5" };

export type Status = "active" | "trial" | "overdue" | "read_only" | "suspended";
export const STATUS_LABEL: Record<Status, [string, string]> = {
  active: ["Active", "teal"], trial: ["Trial", "sky"], overdue: ["Overdue", "coral"], read_only: ["Read-only", "coral"], suspended: ["Suspended", "gray"],
};

/** Total with VAT, for an invoice. */
export const total = (i: { amount?: number | null; vat?: number | null }) => (i.amount ?? 0) + (i.vat ?? 0);
/** Unpaid and past its due date. */
export const isOverdue = (i: { status?: string | null; dueAt?: Date | null; void?: boolean | null }, now = nowMs()) => i.status !== "paid" && !i.void && !!i.dueAt && new Date(i.dueAt).getTime() < now;
export const daysLate = (i: { dueAt?: Date | null }, now = nowMs()) => (i.dueAt ? Math.max(0, Math.floor((now - new Date(i.dueAt).getTime()) / DAY)) : 0);

export type ClientRow = {
  id: string; name: string; slug: string; initials: string; planKey: string; planName: string; status: Status; people: number; seats: number;
  monthly: number; owner: string; ownerEmail: string; state: string; since: Date | null; storageMB: number; overdue: number; oldestLate: number; doc: CompanyDoc;
};

/** The monthly fee before VAT: an agreed Enterprise price, or the plan's price (yearly billing spread over 12 months). */
export function monthlyFee(c: Pick<CompanyDoc, "customPrice" | "billing" | "status" | "planKey">, plan?: { priceMonthly?: number | null; priceYearly?: number | null } | null): number {
  if (c.status === "trial") return 0;
  if (c.customPrice) return c.customPrice;
  if (!plan) return 0;
  return c.billing === "yearly" ? Math.round((plan.priceYearly ?? 0) / 12) : plan.priceMonthly ?? 0;
}

/** Every client company (not Glomac's own workspace) with its people, seats, fee and payment status. */
export async function clientRows(filter: Record<string, unknown> = {}): Promise<ClientRow[]> {
  const companies = await Company.find({ isGlomac: { $ne: true }, ...filter }).sort({ name: 1 }).lean<CompanyDoc[]>();
  const ids = companies.map((c) => c._id);
  const settings = await platformSettings();
  const [plans, seats, owners, unpaid] = await Promise.all([
    Plan.find().lean(),
    seatsByCompany(ids, settings.pricing?.halfSeatTypes ?? undefined),
    User.find({ companyId: { $in: ids }, role: "owner" }).sort({ createdAt: 1 }).select("name email companyId").lean(),
    Invoice.find({ companyId: { $in: ids }, status: { $ne: "paid" }, void: { $ne: true } }).select("companyId amount vat dueAt status").lean(),
  ]);
  const planBy = new Map(plans.map((p) => [p.key, p]));
  const ownerBy = new Map<string, { name: string; email: string }>();
  for (const o of owners) if (!ownerBy.has(String(o.companyId))) ownerBy.set(String(o.companyId), { name: o.name, email: o.email });
  const now = nowMs();
  return companies.map((c) => {
    const plan = planBy.get(c.planKey ?? "free");
    const late = unpaid.filter((i) => String(i.companyId) === String(c._id) && isOverdue(i, now));
    const s = seats.get(String(c._id)) ?? { people: 0, seats: 0 };
    const status: Status = c.status === "suspended" ? "suspended" : c.status === "read_only" ? "read_only" : c.status === "trial" ? "trial" : late.length ? "overdue" : "active";
    return {
      id: String(c._id), name: c.name, slug: c.slug, initials: c.initials || c.name.slice(0, 2).toUpperCase(), planKey: c.planKey ?? "free", planName: plan?.name ?? c.planKey ?? "Free",
      status, people: s.people, seats: s.seats, monthly: monthlyFee(c, plan), owner: ownerBy.get(String(c._id))?.name ?? "", ownerEmail: ownerBy.get(String(c._id))?.email ?? c.email ?? "",
      state: c.state ?? "", since: c.customerSince ?? (c as { createdAt?: Date }).createdAt ?? null, storageMB: c.storageMB ?? 0,
      overdue: late.reduce((sum, i) => sum + total(i), 0), oldestLate: late.reduce((m, i) => Math.max(m, daysLate(i, now)), 0), doc: c,
    };
  });
}

/** Sort for the client tables: biggest monthly fee first, then most people. */
export const byValue = (a: ClientRow, b: ClientRow) => b.monthly - a.monthly || b.people - a.people || a.name.localeCompare(b.name);

/** The pricing rules as stored in PlatformSettings (the inferred schema type is too loose to use directly). */
export type PricingRules = { halfSeatTypes?: string[]; trialDays?: number; trialPlan?: string; yearlyMonths?: number; warnAtPercent?: number; graceDays?: number; nonProfitDiscount?: number };
export const pricingOf = (s: { pricing?: unknown }) => (s.pricing ?? {}) as PricingRules;
export const consoleUrl = () => (process.env.NEXT_PUBLIC_CONSOLE_URL ?? "http://localhost:3001").replace(/\/$/, "");
/** Paystack isn’t wired in yet; change this when payments are connected. */
export const gatewayText = () => "Paystack · not connected";
