import type { Metadata } from "next";
import { FileSignature, Upload } from "lucide-react";
import { Task } from "@workforce/db";
import { Badge, Card, PageHead, Table } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireEmployee } from "@/lib/session";
import { dlong } from "@/lib/time";
import { signDocument, uploadDocument } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "My documents" };

const TONE: Record<string, string> = { Contract: "navy", Letter: "plum", ID: "sand", Certificate: "green", Policy: "teal" };

/** B7: my contracts, IDs, certificates and signed policies. */
export default async function MyDocumentsPage() {
  const ctx = await requireEmployee();
  const e = ctx.employee;
  const toSign = await Task.find({ companyId: ctx.company._id, employeeId: e._id, done: false, title: /sign/i }).lean();
  const docs = [...(e.documents ?? [])].sort((a, b) => new Date(b.uploadedAt ?? 0).getTime() - new Date(a.uploadedAt ?? 0).getTime());
  return (
    <>
      <PageHead title="My documents" sub="Your contracts, IDs, certificates and signed policies" />
      {toSign.map((t) => (
        <form key={String(t._id)} action={signDocument} className="card flex flex-col gap-3 border-gold/60 bg-gold-50">
          <div className="flex items-start gap-3"><FileSignature size={20} className="mt-0.5 flex-none text-gold-800" aria-hidden /><div><b className="text-[15px]">{(t.title ?? "").replace(/^(read and )?sign (the )?/i, "").replace(/^./, (c) => c.toUpperCase())}</b><p className="text-[13px] text-muted">HR asked you to read and sign this{t.due ? ` by ${dlong(t.due)}` : ""}.</p></div></div>
          <input type="hidden" name="task" value={String(t._id)} /><input type="hidden" name="title" value={(t.title ?? "").replace(/^(read and )?sign (the )?/i, "").replace(/^./, (c) => c.toUpperCase())} />
          <label className="flex items-start gap-2.5 text-[14px]"><input type="checkbox" name="agree" required className="mt-1 size-4 accent-teal" />I have read this document and I agree to it.</label>
          <Submit small className="self-start">Sign</Submit>
        </form>
      ))}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card title="Documents" pad={false}>
          <Table
            cols={[{ label: "Document" }, { label: "Details" }, { label: "Type" }]}
            rows={docs.map((d, i) => ({
              key: `${d.name}-${i}`,
              cells: [<b key="n" className="font-semibold">{d.name}</b>, `${d.size ?? ""}${d.uploadedAt ? ` · ${dlong(d.uploadedAt)}` : ""}`, <Badge key="k" tone={TONE[d.kind ?? ""] ?? "gray"}>{d.kind}</Badge>],
              phone: { title: d.name, sub: `${d.size ?? ""}${d.uploadedAt ? ` · ${dlong(d.uploadedAt)}` : ""}`, right: <Badge tone={TONE[d.kind ?? ""] ?? "gray"}>{d.kind}</Badge> },
            }))}
            empty="No documents yet."
          />
        </Card>
        <Card title="Upload a document">
          <form action={uploadDocument} className="flex flex-col gap-3">
            <div className="field"><label htmlFor="kind">Type</label><select id="kind" name="kind" className="inp">{["ID", "Certificate", "Letter", "Contract", "Other"].map((k) => <option key={k}>{k}</option>)}</select></div>
            <div className="field"><label htmlFor="file">File</label><input id="file" name="file" type="file" required accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" className="inp h-auto! py-2" /><span className="hint">PDF, Word or a photo · up to 10 MB</span></div>
            <Submit icon={<Upload size={16} aria-hidden />} pending="Uploading…">Upload</Submit>
          </form>
        </Card>
      </div>
    </>
  );
}
