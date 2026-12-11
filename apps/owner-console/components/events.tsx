import { AlertTriangle, Check, FileText, KeyRound, LifeBuoy, Plus, Settings, TrendingUp, Users, Building2, type LucideIcon } from "lucide-react";

export const EVENT_ICON: Record<string, LucideIcon> = {
  trial: Plus, payment: Check, payment_failed: AlertTriangle, plan: TrendingUp, people: Users, invoice: FileText,
  licence: KeyRound, support: LifeBuoy, settings: Settings, company: Building2,
};
/** Event kinds about money, hidden from the support desk. */
export const MONEY_EVENTS = ["payment", "payment_failed", "invoice", "plan"];
