import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { CertTemplate } from "@workforce/db";
import { Card, PageHead } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { deleteTemplate, saveCertNumbering, saveCertTemplate } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Certificate templates" };

type T = { _id?: unknown; name?: string | null; heading?: string | null; body?: string | null; signatory?: string | null };

function Fields({ t }: { t: T }) {
  const id = String(t._id ?? "new");
  return (
    <form action={saveCertTemplate} className="mt-3 flex flex-col gap-3">
      {t._id ? <input type="hidden" name="id" value={String(t._id)} /> : null}
      <div className="field"><label htmlFor={`n${id}`}>Template name</label><input id={`n${id}`} name="name" className="inp" defaultValue={t.name ?? ""} required /></div>
      <div className="field"><label htmlFor={`h${id}`}>Heading</label><input id={`h${id}`} name="heading" className="inp" defaultValue={t.heading ?? "Certificate of completion"} /></div>
      <div className="field"><label htmlFor={`b${id}`}>Wording</label><textarea id={`b${id}`} name="body" rows={3} className="inp" defaultValue={t.body ?? ""} placeholder="has successfully completed…" /></div>
      <div className="field"><label htmlFor={`s${id}`}>Signatory</label><input id={`s${id}`} name="signatory" className="inp" defaultValue={t.signatory ?? ""} placeholder="Name, title" /></div>
      <Submit small className="self-start">Save template</Submit>
    </form>
  );
}

/** L6: certificate templates and numbering. */
export default async function CertTemplatesPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const list = await CertTemplate.find({ companyId: ctx.company._id }).sort({ createdAt: 1 }).lean();
  const prefix = ctx.company.certPrefix || ctx.company.initials || "CRT";
  const c = ctx.company.colors;
  return (
    <>
      <PageHead title="Certificate templates" sub="Design and wording for each kind of certificate" crumbs={[{ label: "Settings" }]} actions={<a href="#new" className="btn bp"><Plus size={16} aria-hidden />New template</a>} />
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {list.map((t) => (
          <Card key={String(t._id)}>
            <div className="rounded-[10px] border-[3px] p-4 text-center" style={{ borderColor: c?.highlight ?? "#E9B949" }}>
              <span className="mx-auto grid size-9 place-items-center rounded-lg text-[12px] font-extrabold" style={{ background: c?.primary ?? "#14213D", color: c?.highlight ?? "#E9B949" }}>{ctx.company.initials}</span>
              <p className="mt-2 font-display text-[15px] font-bold text-navy">{t.heading}</p>
              <p className="font-display text-[18px] italic text-navy">Sample Name</p>
              <p className="text-[12px] text-muted">Sample Programme {new Date().getUTCFullYear()}</p>
            </div>
            <h3 className="mt-3 font-display text-[15px] font-bold">{t.name}</h3>
            <p className="text-[13px] text-muted">{t.signatory ? `Signed by ${t.signatory}` : "No signatory yet"}</p>
            <details className="mt-1"><summary className="cursor-pointer text-[13.5px] font-semibold text-teal">Edit</summary><Fields t={t} />
              <form action={deleteTemplate} className="mt-2"><input type="hidden" name="id" value={String(t._id)} /><input type="hidden" name="kind" value="cert" /><ConfirmSubmit message={`Delete the “${t.name}” template? Certificates already issued stay valid.`}>Delete template</ConfirmSubmit></form>
            </details>
          </Card>
        ))}
        <Card id="new" title="New template"><Fields t={{}} /></Card>
      </div>
      <Card title="Numbering">
        <form action={saveCertNumbering} className="flex flex-wrap items-end gap-3">
          <div className="field"><label htmlFor="certPrefix">Number prefix</label><input id="certPrefix" name="certPrefix" className="inp w-36" defaultValue={prefix} /></div>
          <Submit>Save</Submit>
          <p className="basis-full text-[13px] text-muted">Certificates are numbered {prefix}-CRT-{new Date().getUTCFullYear()}-0001. Anyone with the number can check it on the public verification page.</p>
        </form>
      </Card>
    </>
  );
}
