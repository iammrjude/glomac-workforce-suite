// apps/hr/lib/session.ts
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { signSession, verifySession, type SessionPayload } from "@workforce/db/auth";
import { Company, connect, Employee, User, type CompanyDoc, type EmployeeDoc, type Role, type UserDoc } from "@workforce/db";

export const COOKIE = "wfs_session";

export async function startSession(payload: SessionPayload, hours = 12) {
  const token = await signSession(payload, hours);
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: hours * 3600 });
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const jar = await cookies();
  return verifySession(jar.get(COOKIE)?.value);
});

export type Ctx = {
  session: SessionPayload;
  user: UserDoc;
  company: CompanyDoc;
  employee: EmployeeDoc | null;
  role: Role;
};

/** The signed-in person, their company and (if they have one) their staff record. Sends them to sign in when needed. */
export const getCtx = cache(async (): Promise<Ctx> => {
  const session = await getSession();
  if (!session || !session.cid) redirect("/sign-in");
  await connect();
  const user = await User.findById(session.uid).lean<UserDoc>();
  if (!user || user.status === "disabled" || !user.companyId) redirect("/sign-in?expired=1");
  /* Signed out here because the password was changed on another device. */
  if ((session.sv ?? 0) !== (user.sessionVersion ?? 0)) redirect("/sign-in?expired=1");
  const company = await Company.findById(user.companyId).lean<CompanyDoc>();
  if (!company) redirect("/sign-in?expired=1");
  const employee = user.employeeId ? await Employee.findById(user.employeeId).lean<EmployeeDoc>() : null;
  return { session, user, company, employee, role: user.role as Role };
});

export const HR_ROLES: Role[] = ["owner", "hr"];
export const ADMIN_ROLES: Role[] = ["owner", "hr"];
export const VIEW_ALL: Role[] = ["owner", "hr", "auditor"];
export const STAFF_ROLES: Role[] = ["employee", "intern", "finance"];
/** Staff Members, Interns and Finance Officers: they see their own records only (the Finance Officer also sees payroll). */
export const isStaffLike = (role: string) => role === "employee" || role === "intern" || role === "finance";

/** Page guard: only these roles may open the page. */
export async function requireRole(roles: Role[]): Promise<Ctx> {
  const ctx = await getCtx();
  if (!roles.includes(ctx.role)) redirect("/no-access");
  return ctx;
}

/** Page guard for screens that need the person's own staff record. */
export async function requireEmployee(): Promise<Ctx & { employee: EmployeeDoc }> {
  const ctx = await getCtx();
  if (!ctx.employee) redirect("/no-access?why=no-staff-record");
  return ctx as Ctx & { employee: EmployeeDoc };
}

export function homeFor(role: string): string {
  if (role === "employee" || role === "intern" || role === "finance") return "/me";
  return "/dashboard";
}

export const ROLE_LABEL: Record<string, string> = {
  owner: "Company Owner", hr: "HR Officer", manager: "Line Manager", employee: "Staff Member", intern: "Intern", auditor: "Auditor · read only", finance: "Finance Officer",
};
