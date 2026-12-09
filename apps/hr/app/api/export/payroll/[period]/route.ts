import { Company, Employee, Payslip, PayrollRun } from "@workforce/db";
import { csv, exportScope } from "../../csv";

/** Files for a payroll run: payment schedule, payroll report, pension and PAYE schedules (CSV, opens in Excel). */
export async function GET(req: Request, { params }: RouteContext<"/api/export/payroll/[period]">) {
  const sc = await exportScope();
  if (!sc || sc.ids) return new Response("Not allowed", { status: 403 });
  const { period } = await params;
  const kind = new URL(req.url).searchParams.get("kind") ?? "payslips";
  const run = await PayrollRun.findOne({ companyId: sc.cid, period }).lean();
  if (!run) return new Response("Not found", { status: 404 });
  const slips = await Payslip.find({ runId: run._id }).lean();
  const people = new Map((await Employee.find({ _id: { $in: slips.map((s) => s.employeeId) } }).lean()).map((e) => [String(e._id), e]));
  const rows = slips.map((s) => ({ s, e: people.get(String(s.employeeId)) })).sort((a, b) => (a.e?.name ?? "").localeCompare(b.e?.name ?? ""));
  if (kind === "bank") return csv(`payments-${period}`, ["Staff ID", "Name", "Bank", "Account (last 4)", "Amount (NGN)", "Narration"], rows.map(({ s, e }) => [e?.staffNo, e?.name, e?.bankName, e?.accountLast4, s.net?.toFixed(2), `Salary ${period}`]));
  if (kind === "pension") return csv(`pension-${period}`, ["Staff ID", "Name", "PFA", "Employee 8%", "Employer 10%", "Total"], rows.filter(({ s }) => (s.pension ?? 0) > 0).map(({ s, e }) => { const er = ((s.basic ?? 0) + (s.housing ?? 0) + (s.transport ?? 0)) * 0.1; return [e?.staffNo, e?.name, e?.pfa, s.pension?.toFixed(2), er.toFixed(2), ((s.pension ?? 0) + er).toFixed(2)]; }));
  if (kind === "paye") {
    const company = await Company.findById(sc.cid).select("tin state").lean();
    return csv(`paye-${period}`, ["Staff ID", "Name", "State", "Employer TIN", "Gross", "PAYE"], rows.filter(({ s }) => (s.paye ?? 0) > 0).map(({ s, e }) => [e?.staffNo, e?.name, company?.state, company?.tin, s.gross?.toFixed(2), s.paye?.toFixed(2)]));
  }
  return csv(`payroll-${period}`, ["Staff ID", "Name", "Staff type", "Gross", "Basic", "Housing", "Transport", "Other", "PAYE", "Pension", "NHF", "WHT", "Cooperative", "Net"], rows.map(({ s, e }) => [e?.staffNo, e?.name, e?.staffType, s.gross, s.basic, s.housing, s.transport, s.other, s.paye, s.pension, s.nhf, s.wht, s.coop, s.net]));
}
