import {
  Award, Bell, BookOpen, Briefcase, Calendar, ChartColumn, Check, ClipboardList, Clock, CreditCard, FileText, GitBranch,
  GraduationCap, House, Inbox, Layers, Mail, MessageSquare, PiggyBank, Settings, Shield, Star, TrendingUp, User, Users, Video,
  type LucideIcon,
} from "lucide-react";

export const ICONS: Record<string, LucideIcon> = {
  home: House, inbox: Inbox, message: MessageSquare, video: Video, mail: Mail, users: Users, layers: Layers, check: Check,
  graduation: GraduationCap, briefcase: Briefcase, pipeline: GitBranch, calendar: Calendar, file: FileText, clock: Clock,
  clipboard: ClipboardList, card: CreditCard, star: Star, trend: TrendingUp, book: BookOpen, award: Award, chart: ChartColumn,
  settings: Settings, shield: Shield, user: User, bell: Bell, piggy: PiggyBank,
};

export function NavIcon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  const I = ICONS[name] ?? FileText;
  return <I size={size} strokeWidth={1.8} aria-hidden className={className} />;
}
