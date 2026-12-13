// apps/owner-console/components/shell/icons.tsx
import { BarChart3, Building2, House, KeyRound, Layers, Mail, ReceiptText, Send, Settings, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = { home: House, building: Building2, receipt: ReceiptText, layers: Layers, key: KeyRound, chart: BarChart3, mail: Mail, send: Send, settings: Settings };

export function NavIcon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  const I = ICONS[name] ?? House;
  return <I size={size} strokeWidth={1.8} className={className} aria-hidden />;
}
