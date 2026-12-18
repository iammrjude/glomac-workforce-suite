// apps/owner-console/lib/session.ts
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { signSession, verifySession, type SessionPayload } from "@workforce/db/auth";
import { connect, User, type UserDoc } from "@workforce/db";

/** A different cookie from the HR app's, so signing in to one never signs you in to the other. */
export const COOKIE = "wfs_console";
const HOURS = 10;

export type ConsoleRole = "owner" | "sales" | "support";
export const ROLE_LABEL: Record<ConsoleRole, string> = { owner: "Owner · full access", sales: "Client companies and invoices", support: "Read-only, only with client permission" };

/** What each Glomac team role may open. */
export const AREAS = {
  overview: ["owner", "sales"],
  companies: ["owner", "sales", "support"],
  companiesEdit: ["owner", "sales"],
  invoices: ["owner", "sales"],
  plans: ["owner"],
  licences: ["owner"],
  usage: ["owner", "sales", "support"],
  support: ["owner", "support"],
  settings: ["owner"],
} as const satisfies Record<string, ConsoleRole[]>;
export type Area = keyof typeof AREAS;

export async function startSession(payload: SessionPayload) {
  const token = await signSession(payload, HOURS);
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: HOURS * 3600 });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export const getSession = cache(async (): Promise<SessionPayload | null> => verifySession((await cookies()).get(COOKIE)?.value));

export type Ctx = { user: UserDoc; role: ConsoleRole; can: (a: Area) => boolean };

/** The signed-in Glomac team member. Anyone else is sent to sign in. */
export const getCtx = cache(async (): Promise<Ctx> => {
  const s = await getSession();
  if (!s || s.role !== "glomac_admin") redirect("/sign-in");
  await connect();
  const user = await User.findById(s.uid).lean<UserDoc>();
  if (!user || user.role !== "glomac_admin" || user.status === "disabled") redirect("/sign-in?expired=1");
  /* Signed out because the password was changed elsewhere. */
  if ((s.sv ?? 0) !== (user.sessionVersion ?? 0)) redirect("/sign-in?expired=1");
  const role = (user.consoleRole ?? "owner") as ConsoleRole;
  return { user, role, can: (a: Area) => (AREAS[a] as readonly string[]).includes(role) };
});

/** Page guard. */
export async function requireArea(area: Area): Promise<Ctx> {
  const ctx = await getCtx();
  if (!ctx.can(area)) redirect("/no-access");
  return ctx;
}

/** The first page each role should land on. */
export function homeFor(role: ConsoleRole): string {
  return role === "support" ? "/support" : "/overview";
}
