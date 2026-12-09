import type { Metadata } from "next";
import { Download } from "lucide-react";
import { Application, Employee } from "@workforce/db";
import { HBars } from "@/components/charts";
import { Card, Kpi, KpiGrid, PageHead } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { InternTabs } from "../tabs";

export const instant = false;
export const metadata: Metadata = { title: "Internship analytics" };

/** K9: applications, acceptance, completion and hiring after internships. */
export default async function InternAnalyticsPage() {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  const cid = ctx.company._id;
  const y = new Date().getUTCFullYear();
  const since = new Date(Date.UTC(y, 0, 1));
  const [apps, lastYear, interns] = await Promise.all([
    Application.find({ companyId: cid, isInternship: true, createdAt: { $gte: since } }).select("stage school").lean(),
    Application.countDocuments({ companyId: cid, isInternship: true, createdAt: { $gte: new Date(Date.UTC(y - 1, 0, 1)), $lt: since } }),
    Employee.find({ companyId: cid, staffType: { $in: ["intern", "nysc", "apprentice"] } }).select("completedAt status school email").lean(),
  ]);
  const accepted = apps.filter((a) => ["accepted", "confirmed"].includes(a.stage)).length + interns.length;
  const finished = interns.filter((i) => i.completedAt).length;
  const ended = interns.filter((i) => i.completedAt || i.status === "exited").length;
  const hiredAfter = await Employee.countDocuments({ companyId: cid, staffType: { $nin: ["intern", "nysc", "apprentice"] }, email: { $in: interns.map((i) => i.email).filter(Boolean) } });
  const funnel = [["Applied", apps.length + interns.length], ["Screened", apps.filter((a) => a.stage !== "applied").length + interns.length], ["Chat", apps.filter((a) => ["chat", "shortlisted", "accepted", "confirmed"].includes(a.stage)).length + interns.length], ["Accepted", accepted], ["Completed", finished], ["Hired after", hiredAfter]] as const;
  const bySchool = new Map<string, number>();
  for (const s of [...apps.map((a) => a.school), ...interns.map((i) => i.school)]) if (s) bySchool.set(s, (bySchool.get(s) ?? 0) + 1);
  const schools = [...bySchool.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const change = lastYear ? Math.round(((apps.length - lastYear) / lastYear) * 100) : 0;
  return (
    <>
      <PageHead title="Internship analytics" sub={`All cohorts · January – ${new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" })}`} actions={<a href="/api/export/interns" className="btn bs"><Download size={16} aria-hidden />Export to Excel</a>} />
      <InternTabs on="analytics" />
      <KpiGrid>
        <Kpi label="Applications" value={apps.length} sub={lastYear ? <><span className={change >= 0 ? "up" : "dn"}>{change >= 0 ? "+" : ""}{change}%</span> on {y - 1}</> : "This year"} />
        <Kpi tone="navy" label="Acceptance rate" value={funnel[0][1] ? `${Math.round((accepted / funnel[0][1]) * 100)}%` : "—"} sub={`${accepted} of ${funnel[0][1]} accepted`} />
        <Kpi tone="green" label="Completion rate" value={ended ? `${Math.round((finished / ended) * 100)}%` : "—"} sub={`${finished} of ${ended} finished`} />
        <Kpi tone="gold" label="Hired after internship" value={hiredAfter} sub={finished ? `${Math.round((hiredAfter / finished) * 100)}% of those who finished` : "—"} />
      </KpiGrid>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="From application to hire" sub="Students at each stage"><HBars items={funnel.map(([label, value]) => ({ label, value }))} /></Card>
        <Card title="Applications by school" sub="Top schools">{schools.length ? <HBars color="#3d5a80" items={schools.map(([label, value]) => ({ label, value }))} /> : <p className="text-[14px] text-muted">No applications yet.</p>}</Card>
      </div>
    </>
  );
}
