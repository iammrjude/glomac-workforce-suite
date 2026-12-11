import Link from "next/link";
import { AlertTriangle, KeyRound, MoreHorizontal, Users } from "lucide-react";
import { Company, Invoice, Licence, LicenceCheckin, Plan, platformSettings } from "@workforce/db";
import { Badge, Card, Kpi, KpiGrid, LinkBtn, PageHead, Table } from "@/components/ui";
import { DAY, daysLate, isOverdue, nowMs } from "@/lib/data";
import { dmed } from "@/lib/time";
import type { Ctx } from "@/lib/session";

const day = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
/** "Today, 06:00", "Yesterday, 18:30", "3 Dec, 06:00". */
function checkedAt(d: Date, now: number) {
  const t = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Africa/Lagos" });
  if (day(d) === day(new Date(now))) return `Today, ${t}`;
  if (day(d) === day(new Date(now - DAY))) return `Yesterday, ${t}`;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }).replace("Sept", "Sep")}, ${t}`;
}

export type KeyState = { label: string; tone: string };
export function keyState(l: { status?: string | null; expiresAt?: Date | null }, company: { status?: string | null } | undefined, lateDays: number, readOnlyAfter: number, now: number): KeyState {
  if (l.status === "revoked") return { label: "Revoked", tone: "gray" };
  if (l.status === "expired" || (l.expiresAt && l.expiresAt.getTime() < now)) return { label: "Expired", tone: "coral" };
  if (company?.status === "suspended") return { label: "Suspended", tone: "gray" };
  if (company?.status === "read_only") return { label: "Read-only", tone: "coral" };
  if (lateDays > 0) { const n = Math.max(0, readOnlyAfter - lateDays); return { label: n ? `Read-only in ${n} day${n === 1 ? "" : "s"}` : "Read-only today", tone: "coral" }; }
  if (l.status === "trial") return { label: "Trial", tone: "sky" };
  return { label: "Active", tone: "teal" };
}

/** O7: licence keys. */
export async function Licences({ ctx }: { ctx: Ctx }) {
  void ctx;
  const now = nowMs();
  const [keys, checkins, plans, s] = await Promise.all([
    Licence.find().sort({ createdAt: 1 }).lean(),
    LicenceCheckin.find().sort({ server: 1 }).lean(),
    Plan.find().select("key name").lean(),
    platformSettings(),
  ]);
  const ids = [...new Set(keys.map((k) => String(k.companyId)))];
  const [companies, unpaid] = await Promise.all([
    Company.find({ _id: { $in: ids } }).select("name status").lean(),
    Invoice.find({ companyId: { $in: ids }, status: { $ne: "paid" }, void: { $ne: true } }).select("companyId dueAt status void").lean(),
  ]);
  const co = new Map(companies.map((c) => [String(c._id), c]));
  const late = new Map<string, number>();
  for (const i of unpaid) if (isOverdue(i, now)) late.set(String(i.companyId), Math.max(late.get(String(i.companyId)) ?? 0, daysLate(i, now)));
  const planName = new Map(plans.map((p) => [p.key, p.name]));
  const readOnlyAfter = s.billing?.readOnlyAfterDays ?? 30;

  const live = keys.filter((k) => k.status !== "revoked" && !(k.expiresAt && k.expiresAt.getTime() < now));
  const active = live.filter((k) => k.status === "active");
  const trials = live.filter((k) => k.status === "trial");
  const seats = live.reduce((a, k) => a + (k.seats ?? 0), 0);
  const renewing = live.filter((k) => k.expiresAt && k.expiresAt.getTime() - now <= 60 * DAY).sort((a, b) => a.expiresAt!.getTime() - b.expiresAt!.getTime());
  const short = (n?: string) => (n ?? "").replace(/ (Services|Ltd|Limited|Processors|Co-op)$/i, "");
  const keyChip = (k: string) => <code className="rounded-md bg-surface px-1.5 py-1 font-mono text-[12.5px] font-bold whitespace-nowrap text-ink">{k}</code>;

  return (
    <>
      <PageHead title="Licence keys" sub="Keys for self-hosted installs: each key is tied to a company, a seat limit and an expiry date"
        actions={<LinkBtn variant="p" href="/licences/new" icon={KeyRound}>Issue licence</LinkBtn>} />
      <Card title="Licence keys" action={<span className="text-[13px] text-muted">Self-hosted keys check in every 24 hours</span>} pad={false}>
        <Table caption="Licence keys"
          cols={[{ label: "Key" }, { label: "Company" }, { label: "Plan", hide: "lg" }, { label: "Hosting" }, { label: "Renews", className: "whitespace-nowrap" }, { label: "Status" }, { label: "", className: "w-12" }]}
          rows={keys.map((k) => {
            const c = co.get(String(k.companyId));
            const st = keyState(k, c, late.get(String(k.companyId)) ?? 0, readOnlyAfter, now);
            const plan = k.status === "trial" ? `Trial · ${planName.get(k.planKey ?? "") ?? ""} features` : `${planName.get(k.planKey ?? "") ?? k.planKey} · ${k.hosting === "self" ? "self-hosted" : "cloud"}`;
            const hosting = k.hosting === "self" ? `${k.servers ?? 0} server${k.servers === 1 ? "" : "s"}` : "Cloud";
            const more = <Link href={`/licences/${k._id}`} aria-label={`Manage ${k.key}`} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface"><MoreHorizontal size={18} aria-hidden /></Link>;
            return {
              key: String(k._id),
              cells: [keyChip(k.key), c ? <Link href={`/companies/${c._id}`} className="text-ink no-underline hover:underline">{c.name}</Link> : "—", plan, <span key="h" className="text-muted">{hosting}</span>, <span key="r" className="whitespace-nowrap">{dmed(k.expiresAt)}</span>, <Badge key="s" tone={st.tone}>{st.label}</Badge>, more],
              phone: { title: keyChip(k.key), sub: c?.name, right: <Badge tone={st.tone}>{st.label}</Badge>, kv: [["Plan", plan], ["Hosting", hosting], ["Renews", dmed(k.expiresAt)]], meta: <LinkBtn small href={`/licences/${k._id}`} className="w-full">Manage key</LinkBtn> },
            };
          })}
          empty="No licence keys yet. Issue one for a self-hosted install." />
      </Card>
      <KpiGrid cols={3}>
        <Kpi icon={KeyRound} tone="teal" label="Active keys" value={active.length} sub={`${trials.length} trial key${trials.length === 1 ? "" : "s"}`} />
        <Kpi icon={Users} tone="navy" label="Seats licensed" value={seats.toLocaleString("en-NG")} sub={`Across ${new Set(live.map((k) => String(k.companyId))).size} companies`} />
        <Kpi icon={AlertTriangle} tone="coral" label="Renewals in 60 days" value={renewing.length} sub={renewing.length ? renewing.map((k) => short(co.get(String(k.companyId))?.name)).join(", ") : "None due"} />
      </KpiGrid>
      <Card title="Self-hosted check-ins" action={<span className="text-[13px] text-muted">Keys check in every 24 hours</span>} pad={false}>
        <Table caption="Self-hosted check-ins"
          cols={[{ label: "Server" }, { label: "Company" }, { label: "Version", hide: "lg" }, { label: "Last check-in" }, { label: "Seats used" }, { label: "Status" }]}
          rows={checkins.map((h) => {
            const k = keys.find((x) => String(x._id) === String(h.licenceId));
            const c = co.get(String(h.companyId));
            const age = now - new Date(h.at).getTime();
            const st = k?.status === "revoked" ? { label: "Key revoked", tone: "gray" } : age <= 36 * 3600e3 ? { label: "Healthy", tone: "green" } : age <= 72 * 3600e3 ? { label: "Late", tone: "gold" } : { label: "Not checking in", tone: "coral" };
            const used = h.standby ? "Standby" : `${(h.seatsUsed ?? 0).toLocaleString("en-NG")} of ${(k?.seats ?? 0).toLocaleString("en-NG")}`;
            const srv = <code className="font-mono text-[13px] font-bold text-ink">{h.server}</code>;
            return {
              key: String(h._id),
              cells: [srv, c?.name ?? "—", h.version || "—", checkedAt(new Date(h.at), now), used, <Badge key="s" tone={st.tone}>{st.label}</Badge>],
              phone: { title: srv, sub: c?.name, right: <Badge tone={st.tone}>{st.label}</Badge>, kv: [["Version", h.version || "—"], ["Last check-in", checkedAt(new Date(h.at), now)], ["Seats used", used]] },
            };
          })}
          empty="No self-hosted servers have checked in yet." />
      </Card>
    </>
  );
}
