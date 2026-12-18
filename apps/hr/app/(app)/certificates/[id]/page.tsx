// apps/hr/app/(app)/certificates/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ban } from "lucide-react";
import { Certificate, CertTemplate } from "@workforce/db";
import { ConfirmSubmit, CopyButton, PrintButton } from "@/components/client";
import { Badge, PageHead } from "@/components/ui";
import { idOrNull } from "@/lib/data";
import { getCtx, isStaffLike } from "@/lib/session";
import { dlong } from "@/lib/time";
import { revokeCert } from "../../performance/actions";

export const instant = false;
export const metadata: Metadata = { title: "Certificate" };

/** H7: one certificate, ready to print, with its public check link. */
export default async function CertificatePage({ params }: PageProps<"/certificates/[id]">) {
  const ctx = await getCtx();
  const id = idOrNull((await params).id);
  const c = id ? await Certificate.findOne({ _id: id, companyId: ctx.company._id }).lean() : null;
  if (!c) notFound();
  if ((isStaffLike(ctx.role)) && String(c.employeeId) !== String(ctx.employee?._id)) notFound();
  const tpl = await CertTemplate.findOne({ companyId: ctx.company._id, name: c.kind === "internship" ? /intern/i : /training/i }).lean();
  const site = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002";
  const check = `${site}/${ctx.company.slug}/verify?no=${encodeURIComponent(c.number)}`;
  const color = ctx.company.colors ?? { primary: "#14213D", accent: "#1F7A70", highlight: "#E9B949" };
  const admin = ctx.role === "owner" || ctx.role === "hr";
  return (
    <>
      <div className="no-print"><PageHead title="Certificate" sub={`${c.recipientName} · ${c.title}`} crumbs={[{ label: "Certificates", href: "/certificates" }, { label: c.number }]} actions={<><CopyButton text={check} small={false}>Copy check link</CopyButton><PrintButton variant="p">Download PDF</PrintButton></>} /></div>
      {c.revoked ? <div className="note coral no-print"><Ban size={16} aria-hidden className="mt-0.5 flex-none" />This certificate was revoked. The public check shows it as revoked.</div> : null}
      <article className="mx-auto w-full max-w-225 rounded-2xl border-10 bg-white p-6 text-center shadow-[0_1px_2px_rgb(16_24_40/.04)] sm:p-12" style={{ borderColor: color.primary ?? "#14213D" }}>
        <div className="flex items-center justify-center gap-2.5"><span className="grid size-10 place-items-center rounded-[10px] font-display text-[14px] font-extrabold" style={{ background: color.highlight ?? "#E9B949", color: color.primary ?? "#14213D" }}>{ctx.company.initials}</span><b className="font-display text-[17px] text-navy">{ctx.company.name}</b></div>
        <h1 className="mt-6 text-[26px]! sm:text-[34px]!" style={{ color: color.primary ?? "#14213D" }}>{tpl?.heading ?? "Certificate of completion"}</h1>
        <p className="mt-4 text-[14px] text-muted">This certifies that</p>
        <p className="mt-2 font-display text-[26px] font-extrabold text-ink sm:text-[32px]">{c.recipientName}</p>
        <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed">has completed <b>{c.title}</b>{c.detail ? <>, {c.detail}</> : null}.</p>
        <div className="mx-auto mt-10 grid max-w-xl grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="border-t border-line pt-2 text-[13px]"><b className="block">{tpl?.signatory?.split(",")[0] ?? ctx.user.name}</b><span className="text-muted">{tpl?.signatory?.split(",").slice(1).join(",").trim() || "HR"}</span></div>
          <div className="border-t border-line pt-2 text-[13px]"><b className="block">{ctx.company.name}</b><span className="text-muted">{ctx.company.address || "Lagos"}</span></div>
        </div>
        <p className="mt-8 text-[12px] text-muted">Issued {dlong(c.issuedAt)} · Certificate ID <b>{c.number}</b> · Check it at {check.replace(/^https?:\/\//, "").split("?")[0]}</p>
        {c.revoked ? <Badge tone="coral" className="mt-3">Revoked</Badge> : null}
      </article>
      {admin && !c.revoked ? <form action={revokeCert} className="no-print flex justify-end"><input type="hidden" name="id" value={String(c._id)} /><ConfirmSubmit message={`Revoke ${c.number}? Anyone who checks it will see it was revoked.`}>Revoke certificate</ConfirmSubmit></form> : null}
    </>
  );
}
