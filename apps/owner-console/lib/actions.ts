import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@workforce/db";
import { getCtx, type Area, type Ctx } from "./session";

/** For server actions: the person must be allowed to change this area. */
export async function mutCtx(area: Area): Promise<Ctx> {
  const ctx = await getCtx();
  if (!ctx.can(area)) redirect("/no-access");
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
  return Number.isFinite(n) ? n : NaN;
}
export function bool(fd: FormData, key: string): boolean {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
}
export function date(fd: FormData, key: string): Date | undefined {
  const s = str(fd, key);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined;
  const d = new Date(`${s}T09:00:00+01:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function withMsg(path: string, key: "ok" | "err", message: string) {
  const [base, hash] = path.split("#");
  return `${base}${base!.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(message)}${hash ? `#${hash}` : ""}`;
}

/** Finish an action: refresh the page and show a green message. */
export function done(path: string, message: string): never {
  revalidatePath("/", "layout");
  redirect(withMsg(path, "ok", message));
}
/** Stop an action and show a red message. */
export function fail(path: string, message: string): never {
  redirect(withMsg(path, "err", message));
}

/** Console actions go in the audit log (with no company when they are platform-wide). */
export async function log(ctx: Ctx, action: string, target = "", companyId?: unknown) {
  await audit(companyId ? String(companyId) : undefined, `${ctx.user.name} (Glomac)`, action, target);
}
