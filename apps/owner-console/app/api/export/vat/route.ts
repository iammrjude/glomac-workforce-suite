import { Company, Invoice } from "@workforce/db";
import { apiUser, csv, forbidden } from "@/lib/api";

/** VAT report: invoices paid in a month (default: this month), for filing with FIRS. */
export async function GET(req: Request) {
  if (!(await apiUser("invoices"))) return forbidden();
  const m = new URL(req.url).searchParams.get("month") ?? "";
  const now = new Date();
  const [y, mo] = /^\d{4}-\d{2}$/.test(m) ? m.split("-").map(Number) : [now.getUTCFullYear(), now.getUTCMonth() + 1];
  const from = new Date(Date.UTC(y!, mo! - 1, 1) - 3600e3), to = new Date(Date.UTC(y!, mo!, 1) - 3600e3);
  const paid = await Invoice.find({ status: "paid", paidAt: { $gte: from, $lt: to }, void: { $ne: true } }).sort({ paidAt: 1 }).lean();
  const cos = new Map((await Company.find({ _id: { $in: paid.map((i) => i.companyId) } }).select("name tin").lean()).map((c) => [String(c._id), c]));
  const rows = paid.map((i) => [i.number, cos.get(String(i.companyId))?.name, cos.get(String(i.companyId))?.tin, i.issuedAt, i.paidAt, i.amount, i.vat, (i.amount ?? 0) + (i.vat ?? 0), i.method, i.fee]);
  const sum = (k: number) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0);
  rows.push(["Total", "", "", "", "", sum(5), sum(6), sum(7), "", sum(9)]);
  return csv(`vat-report-${y}-${String(mo).padStart(2, "0")}`, ["Invoice", "Company", "Company TIN", "Issued", "Paid", "Amount before VAT (₦)", "VAT (₦)", "Total (₦)", "Method", "Paystack fee (₦)"], rows);
}
