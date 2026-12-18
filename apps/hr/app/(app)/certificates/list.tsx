// apps/hr/app/(app)/certificates/list.tsx
import Link from "next/link";
import { Award, ExternalLink, Plus, ShieldCheck } from "lucide-react";
import { Certificate } from "@workforce/db";
import { Badge, Kpi, KpiGrid, LinkBtn, PageHead, Table, Who } from "@/components/ui";
import type { Ctx } from "@/lib/session";
import { dshort } from "@/lib/time";
import { isStaffLike } from "@/lib/session";

/** H6: every certificate, with public verification. */
export async function CertificateList({ ctx }: { ctx: Ctx }) {
  const staff = isStaffLike(ctx.role);
  const list = await Certificate.find({ companyId: ctx.company._id, ...(staff ? { employeeId: ctx.employee?._id ?? null } : {}) }).sort({ issuedAt: -1 }).limit(200).lean();
  const y = new Date().getUTCFullYear();
  const thisYear = list.filter((c) => new Date(c.issuedAt).getUTCFullYear() === y);
  const site = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002";
  const admin = ctx.role === "owner" || ctx.role === "hr";
  return (
    <>
      <PageHead title="Certificates" sub="Completion, training and internship certificates with public verification" actions={<><a href={`${site}/${ctx.company.slug}/verify`} target="_blank" rel="noreferrer" className="btn bs"><ExternalLink size={16} aria-hidden />Verification page</a>{admin ? <><LinkBtn href="/settings/certificates">Templates</LinkBtn><LinkBtn variant="p" href="/certificates/new" icon={Plus}>Issue certificate</LinkBtn></> : null}</>} />
      <KpiGrid cols={3}>
        <Kpi icon={Award} label={`Issued in ${y}`} value={thisYear.length} sub={`${list.length} in total`} />
        <Kpi icon={ShieldCheck} tone="navy" label="Internship certificates" value={list.filter((c) => c.kind === "internship").length} sub="SIWES, NYSC and trainees" />
        <Kpi tone="coral" label="Revoked" value={list.filter((c) => c.revoked).length} sub="Shown as revoked on the public check" />
      </KpiGrid>
      <Table
        caption="Certificates"
        cols={[{ label: "Number" }, { label: "Issued to" }, { label: "Title" }, { label: "Type", hide: "lg" }, { label: "Issued", hide: "md" }, { label: "Status" }, { label: "" }]}
        rows={list.map((c) => ({
          key: String(c._id), href: `/certificates/${c._id}`,
          cells: [<code key="n" className="text-[12.5px]">{c.number}</code>, <Who key="w" name={c.recipientName} size={28} />, <span key="t" className="line-clamp-2">{c.title}</span>, c.kind === "internship" ? "Internship" : "Completion", dshort(c.issuedAt), c.revoked ? <Badge key="s" tone="coral">Revoked</Badge> : <Badge key="s" tone="teal">Valid</Badge>, <Link key="v" href={`/certificates/${c._id}`} className="btn bs sm">View</Link>],
          phone: { title: c.recipientName, sub: `${c.title} · ${c.number}`, right: c.revoked ? <Badge tone="coral">Revoked</Badge> : <Badge tone="teal">Valid</Badge> },
        }))}
        empty="No certificates yet."
      />
    </>
  );
}
