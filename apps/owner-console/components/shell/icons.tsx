import { BarChart3, Building2, House, KeyRound, Layers, Mail, ReceiptText, Settings, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = { home: House, building: Building2, receipt: ReceiptText, layers: Layers, key: KeyRound, chart: BarChart3, mail: Mail, settings: Settings };

export function NavIcon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  const I = ICONS[name] ?? House;
  return <I size={size} strokeWidth={1.8} className={className} aria-hidden />;
}
