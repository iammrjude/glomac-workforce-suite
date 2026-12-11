import type { Metadata } from "next";
import { FilePlus } from "lucide-react";
import { Company } from "@workforce/db";
import { Dialog } from "@/components/dialog";
import { Submit } from "@/components/client";
import { LinkBtn } from "@/components/ui";
import { requireArea } from "@/lib/session";
import { Invoices } from "../view";
import { newInvoice } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "New invoice" };

/** A one-off invoice. Monthly plan invoices are created automatically on the 1st. */
export default async function NewInvoicePage({ searchParams }: PageProps<"/invoices/new">) {
  const ctx = await requireArea("invoices");
  const companies = await Company.find({ isGlomac: { $ne: true } }).sort({ name: 1 }).select("name").lean();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  return (
    <>
      <Invoices ctx={ctx} q={await searchParams} />
      <Dialog title="New invoice" sub="For one-off charges. Monthly plan invoices are created automatically on the 1st." icon={FilePlus} close="/invoices"
        footer={<><LinkBtn href="/invoices">Cancel</LinkBtn><Submit form="inv-f" pending="Creating…">Create invoice</Submit></>}>
        <form id="inv-f" action={newInvoice} className="grid gap-4 sm:grid-cols-2">
          <div className="field sm:col-span-2"><label htmlFor="companyId">Company</label><select id="companyId" name="companyId" required className="inp" defaultValue=""><option value="" disabled>Choose a company</option>{companies.map((c) => <option key={String(c._id)} value={String(c._id)}>{c.name}</option>)}</select></div>
          <div className="field sm:col-span-2"><label htmlFor="description">Description</label><input id="description" name="description" required maxLength={120} className="inp" placeholder="e.g. Onboarding and data import" /></div>
          <div className="field"><label htmlFor="amount">Amount before VAT (₦)</label><input id="amount" name="amount" inputMode="numeric" required className="inp" /></div>
          <div className="field"><label htmlFor="issuedAt">Issue date</label><input id="issuedAt" name="issuedAt" type="date" defaultValue={today} className="inp" /></div>
          <div className="field"><label htmlFor="periodStart">Period from (optional)</label><input id="periodStart" name="periodStart" type="date" className="inp" /></div>
          <div className="field"><label htmlFor="periodEnd">Period to (optional)</label><input id="periodEnd" name="periodEnd" type="date" className="inp" /></div>
          <div className="field sm:col-span-2"><label htmlFor="detail">Line detail (optional)</label><input id="detail" name="detail" maxLength={120} className="inp" /></div>
        </form>
      </Dialog>
    </>
  );
}
