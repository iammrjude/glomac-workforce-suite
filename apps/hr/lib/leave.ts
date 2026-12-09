import "server-only";
import type { CompanyDoc, EmployeeDoc } from "@workforce/db";

export type Balance = { key: string; name: string; days: number; taken: number; left: number; paid: boolean };

/** Leave balances for one person from the company's leave types (L4). Interns get 6 days for the programme. */
export function balances(company: Pick<CompanyDoc, "leaveTypes"> & { leaveByType?: unknown }, emp: Pick<EmployeeDoc, "leaveTaken" | "staffType">): Balance[] {
  const taken = (emp.leaveTaken ?? {}) as unknown as Record<string, number> | Map<string, number>;
  const get = (k: string) => Number(taken instanceof Map ? taken.get(k) : taken[k]) || 0;
  const intern = emp.staffType === "intern" || emp.staffType === "nysc";
  const types = (company.leaveTypes ?? []).filter((t) => !(intern && t.key === "maternity"));
  return types.map((t) => {
    const byType = company.leaveByType as Map<string, number> | Record<string, number> | undefined;
    const custom = byType ? Number(byType instanceof Map ? byType.get(emp.staffType ?? "") : byType[emp.staffType ?? ""]) : NaN;
    const days = t.key === "annual" && Number.isFinite(custom) ? custom : intern && t.key === "annual" ? 6 : Number(t.days ?? 0);
    const used = get(t.key ?? "");
    return { key: t.key ?? "", name: t.name ?? t.key ?? "", days, taken: used, left: Math.max(0, days - used), paid: t.paid !== false };
  });
}
