// apps/hr/lib/actions.ts
import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, type Role } from "@workforce/db";
import { getCtx, type Ctx } from "./session";

/** For server actions: check the role and block changes while the workspace is read-only. */
export async function mutCtx(roles?: Role[]): Promise<Ctx> {
  const ctx = await getCtx();
  if (ctx.role === "auditor") redirect("/no-access?why=read-only");
  if (roles && !roles.includes(ctx.role)) redirect("/no-access");
  if (ctx.company.status === "read_only" || ctx.company.status === "suspended") {
    redirect("/settings/billing?err=" + encodeURIComponent(ctx.company.lockReason === "console" ? "Your workspace is suspended. Contact Glomac support." : "Your workspace is read-only. Pay the overdue invoice, or choose a plan, and it unlocks straight away."));
  }
  return ctx;
}

export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
export function strs(fd: FormData, key: string): string[] {
  return fd.getAll(key).filter((v): v is string => typeof v === "string").map((v) => v.trim()).filter(Boolean);
}
export function num(fd: FormData, key: string): number {
  const n = Number(str(fd, key).replace(/[₦,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
}
export function date(fd: FormData, key: string): Date | undefined {
  const s = str(fd, key);
  if (!s) return undefined;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
export function bool(fd: FormData, key: string): boolean {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
}
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function withMsg(path: string, key: "ok" | "err", message: string) {
  const [base, hash] = path.split("#");
  return `${base}${base!.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(message)}${hash ? `#${hash}` : ""}`;
}

/** Finish an action: refresh the page and show a green message. */
export function done(path: string, message: string): never {
  revalidatePath(path.split("?")[0]!);
  redirect(withMsg(path, "ok", message));
}
/** Stop an action and show a red message. */
export function fail(path: string, message: string): never {
  redirect(withMsg(path, "err", message));
}

export async function log(ctx: Ctx, action: string, target = "") {
  await audit(ctx.company._id, ctx.user.name, action, target);
}
