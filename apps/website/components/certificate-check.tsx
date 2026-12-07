import { BadgeCheck, Search, ShieldX } from "lucide-react";
import { Certificate, Company } from "@workforce/db";
import { pageDb } from "@/lib/db";
import { buttonClass } from "./ui";

const date = (d?: Date | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" }) : "");

/** Certificate number box plus the result. `companyId` limits the search to one company's certificates. */
export async function CertificateCheck({ number, action, companyId }: { number: string; action: string; companyId?: string }) {
  const no = number.trim().toUpperCase().slice(0, 40);
  let result: React.ReactNode = null;
  if (no) {
    await pageDb();
    const cert = await Certificate.findOne(companyId ? { number: no, companyId } : { number: no }).lean();
    const company = cert ? await Company.findById(cert.companyId).select("name email").lean() : null;
    if (cert && !cert.revoked) {
      result = (
        <section aria-labelledby="cert-ok" className="rounded-2xl border border-teal/40 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-full bg-teal-50 text-teal"><BadgeCheck size={26} aria-hidden /></span><div><h2 id="cert-ok" className="font-display text-xl font-extrabold">Valid certificate</h2><p className="text-sm text-muted">Checked just now</p></div></div>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            {[["Issued to", cert.recipientName], ["Certificate", cert.title], ["Type", cert.kind === "internship" ? "Internship" : "Completion"], ["Issued", date(cert.issuedAt)], ["Issued by", company?.name ?? ""], ["Number", cert.number], ...(cert.detail ? [["Details", cert.detail]] : [])].map(([k, v]) => (
              <div key={k}><dt className="text-[12.5px] text-muted">{k}</dt><dd className="font-semibold text-ink">{v}</dd></div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-muted">Not matching? Contact {company?.name ?? "the issuing company"}{company?.email ? ` HR at ${company.email}` : ""}.</p>
        </section>
      );
    } else if (cert) {
      result = (
        <section aria-labelledby="cert-bad" className="rounded-2xl border border-coral/40 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-full bg-coral-50 text-coral"><ShieldX size={26} aria-hidden /></span><h2 id="cert-bad" className="font-display text-xl font-extrabold">This certificate is not valid</h2></div>
          <p className="mt-4 leading-relaxed text-[#3a4456]">Certificate {cert.number} was revoked by {company?.name ?? "the issuing company"}. If you think this is a mistake, contact {company?.email ? `their HR team at ${company.email}` : "their HR team"}.</p>
        </section>
      );
    } else {
      result = (
        <section aria-labelledby="cert-none" className="rounded-2xl border border-line bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-full bg-gold-50 text-gold-800"><Search size={24} aria-hidden /></span><h2 id="cert-none" className="font-display text-xl font-extrabold">We couldn’t find {no}</h2></div>
          <p className="mt-4 leading-relaxed text-[#3a4456]">Check for typing mistakes — numbers look like AN-CRT-2026-0591. The letter O and the number 0 are easy to mix up. If it still isn’t found, the certificate may not be genuine: ask the person who showed it to you.</p>
        </section>
      );
    }
  }
  return (
    <div className="flex flex-col gap-6">
      <form action={action} method="get" className="flex flex-col gap-2 sm:flex-row sm:items-end" role="search">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="cert-no" className="text-[13px] font-semibold text-ink">Certificate number</label>
          <input id="cert-no" name="no" defaultValue={no} required placeholder="e.g. AN-CRT-2026-0591" autoComplete="off" className="h-12 w-full rounded-[10px] border border-[#d5dae1] bg-white px-3 font-mono text-[15px] uppercase outline-none focus:border-teal focus:ring-2 focus:ring-teal/20" />
        </div>
        <button type="submit" className={buttonClass("primary", "lg")}>Check</button>
      </form>
      {result}
    </div>
  );
}
