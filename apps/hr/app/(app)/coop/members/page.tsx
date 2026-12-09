import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { CoopMember, Employee } from "@workforce/db";
import { Badge, Card, Kpi, KpiGrid, PageHead, Table, Who } from "@/components/ui";
import { naira } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { dlong } from "@/lib/time";
import { eligibleFrom, isEligible, saved } from "../rules";

export const instant = false;
export const metadata: Metadata = { title: "Cooperative members" };

const month = (d?: Date | null) => (d ? new Date(d).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "");

/** C4: cooperative members, for Glomac HR. */
export default async function CoopMembersPage() {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  if (!ctx.company.isGlomac || !(ctx.company.modules ?? []).includes("coop")) notFound();
  const [members, staffCount] = await Promise.all([
    CoopMember.find({ companyId: ctx.company._id, status: { $ne: "left" } }).lean(),
    Employee.countDocuments({ companyId: ctx.company._id, status: { $ne: "exited" } }),
  ]);
  const people = new Map((await Employee.find({ _id: { $in: members.map((m) => m.employeeId) } }).select("name department monthlyGross").lean()).map((p) => [String(p._id), p]));
  const last = members.flatMap((m) => m.contributions ?? []).map((c) => c.period ?? "").sort().at(-1) ?? "";
  const lastTotal = members.reduce((s, m) => s + (m.contributions ?? []).filter((c) => c.period === last).reduce((a, c) => a + (c.amount ?? 0), 0), 0);
  const thisMonth = new Date(); thisMonth.setUTCDate(1); thisMonth.setUTCHours(0, 0, 0, 0);
  const fresh = members.filter((m) => m.joinedAt && new Date(m.joinedAt) >= thisMonth);
  const rows = members.map((m) => ({ m, p: people.get(String(m.employeeId)) })).sort((a, b) => (a.p?.name ?? "").localeCompare(b.p?.name ?? ""));
  return (
    <>
      <PageHead title="Cooperative members" sub="Glomac staff who chose to join · deductions go out with payroll" actions={<a className="btn bs" href="/api/export/coop"><Download size={16} aria-hidden />Export for the cooperative</a>} />
      <KpiGrid>
        <Kpi label="Members" value={`${members.length} of ${staffCount}`} sub="Staff who opted in" />
        <Kpi label={`Deducted${last ? ` in ${new Date(`${last}-15`).toLocaleDateString("en-GB", { month: "long" })}` : ""}`} value={naira(lastTotal)} sub="Paid to the cooperative with payroll" />
        <Kpi label="Eligible to take" value={`${members.filter(isEligible).length} members`} sub="Saved for 6 months or more" tone="gold" />
        <Kpi label="New this month" value={fresh.length} sub={fresh.map((m) => people.get(String(m.employeeId))?.name).filter(Boolean).join(", ") || "None"} tone="navy" />
      </KpiGrid>
      <Card pad={false} title="Members">
        <Table caption="Cooperative members" empty="No one has joined yet."
          cols={[{ label: "Member" }, { label: "Rate", num: true }, { label: "Monthly", num: true }, { label: "Saved", num: true, hide: "md" }, { label: "Since", hide: "md" }, { label: "Can take" }]}
          rows={rows.map(({ m, p }) => {
            const ok = isEligible(m);
            const can = ok ? <Badge tone="green">Eligible</Badge> : <span className="text-[13px] text-muted">{dlong(eligibleFrom(m.joinedAt ?? new Date()))}</span>;
            return { key: String(m._id), cells: [<Who key="w" name={p?.name ?? "Former staff"} sub={p?.department} />, `${m.percent}%`, naira((p?.monthlyGross ?? 0) * m.percent / 100), naira(saved(m)), month(m.joinedAt), can], phone: { title: p?.name ?? "Former staff", sub: `${m.percent}% · ${naira((p?.monthlyGross ?? 0) * m.percent / 100)} a month · saved ${naira(saved(m))}`, right: ok ? <Badge tone="green">Eligible</Badge> : undefined } };
          })} />
      </Card>
      <p className="text-[12.5px] text-muted">Only members, their rates and payroll deductions are shown here. Withdrawals and balances held by the cooperative are managed by the cooperative itself.</p>
    </>
  );
}
