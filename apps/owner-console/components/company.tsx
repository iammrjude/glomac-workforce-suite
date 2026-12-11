import Link from "next/link";
import { avatarTone, Badge } from "./ui";
import { PLAN_TONE, STATUS_LABEL, type Status } from "@/lib/data";

/** A client company's initials in a soft circle, as in the design. */
export function CoMark({ name, initials, size = 34 }: { name: string; initials: string; size?: number }) {
  if (size > 44) return <span aria-hidden className="grid shrink-0 place-items-center rounded-[14px] bg-gold font-display font-extrabold text-navy" style={{ width: size, height: size, fontSize: Math.round(size / 3) }}>{initials.slice(0, 2).toUpperCase()}</span>;
  const [bg, fg] = avatarTone(name);
  return <span aria-hidden className="av" style={{ width: size, height: size, background: bg, color: fg }}>{initials.slice(0, 2).toUpperCase()}</span>;
}

/** Company name with its owner and state underneath. */
export function CoWho({ id, name, initials, sub, link = true }: { id: string; name: string; initials: string; sub?: string; link?: boolean }) {
  const body = (
    <span className="who">
      <CoMark name={name} initials={initials} />
      <span className="min-w-0"><b>{name}</b>{sub ? <span className="block">{sub}</span> : null}</span>
    </span>
  );
  return link ? <Link href={`/companies/${id}`} className="text-inherit no-underline hover:[&_b]:text-teal">{body}</Link> : body;
}

export function PlanBadge({ planKey, name }: { planKey: string; name: string }) {
  return <Badge tone={PLAN_TONE[planKey] ?? "gray"}>{name}</Badge>;
}

export function StatusBadge({ status }: { status: Status }) {
  const [label, tone] = STATUS_LABEL[status];
  return <Badge tone={tone}>{label}</Badge>;
}
