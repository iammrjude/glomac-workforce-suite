// apps/hr/app/(app)/settings/emails/sample.ts
import "server-only";
import { Employee } from "@workforce/db";
import type { EmailKind } from "@/lib/emails";
import type { Ctx } from "@/lib/session";

/** Example values for previews, using real names from the company where we can. */
export async function sample(ctx: Ctx, kind: EmailKind): Promise<Record<string, string>> {
  const base = process.env.NEXT_PUBLIC_HR_URL ?? "";
  const someone = await Employee.findOne({ companyId: ctx.company._id, staffType: "full_time", status: { $ne: "exited" } }).select("name").lean();
  const intern = await Employee.findOne({ companyId: ctx.company._id, staffType: "intern" }).select("name department school").lean();
  const name = someone?.name ?? "Tunde Adeyemi", first = name.split(" ")[0]!;
  const iname = intern?.name ?? "Kemi Afolabi";
  const by = ctx.user.name;
  const d: Record<EmailKind, Record<string, string>> = {
    invite: { first, by, role: "a manager", expires: "in 7 days", link: `${base}/invite/…` },
    payslip: { first, month: "November", net: "₦508,972", bank: "GTBank ••••4521", date: "28 Nov 2026", period: "November 2026", link: `${base}/me/pay` },
    leave: { first, by, type: "annual leave", dates: "1–3 December", days: "3", left: "You have 6 days of annual leave left this year.", link: `${base}/me/leave` },
    offer: { first, name, role: "Sales Executive", start: "4 January 2027", pay: "₦380,000", by: "18 December 2026" },
    interview: { first, role: "Sales Executive", when: "Thursday 26 November 2026, 10:00 am", where: ctx.company.address || "Head office", panel: by, length: "About 45 minutes" },
    acceptance: { first: iname.split(" ")[0]!, department: intern?.department || "Marketing", dates: "1 March to 31 August 2027", stipend: "₦80,000", by: "in 7 days", ref: `${ctx.company.initials}-SIW-2027-014`, link: `${base}/accept/…` },
    placement: { supervisor: "Dr. Abdulkadir", student: iname, matric: "21/66MC045", dates: "1 March to 31 August 2027", link: `${base}/supervisor/…` },
    completion: { first: iname.split(" ")[0]!, dates: "1 June – 27 November 2026", number: `${ctx.company.certPrefix || ctx.company.initials}-CRT-2026-0592`, link: `${process.env.NEXT_PUBLIC_WEBSITE_URL ?? ""}/verify` },
  };
  return d[kind];
}
