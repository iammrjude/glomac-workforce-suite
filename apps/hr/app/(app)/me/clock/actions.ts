// apps/hr/app/(app)/me/clock/actions.ts
"use server";

import { checkLocation } from "@workforce/db";
import { clock, hm } from "@/lib/clock";
import { done, fail, mutCtx, num, str } from "@/lib/actions";

/**
 * Clock in or out from the phone. If the company has set branch locations (Settings → Company → Branch locations),
 * the phone must be within the allowed distance of a branch, unless this person may clock in from anywhere.
 */
export async function clockMe(fd: FormData) {
  const ctx = await mutCtx();
  if (!ctx.employee) fail("/me/clock", "Your account isn’t linked to a staff record. Ask HR.");
  const pos = str(fd, "lat") && str(fd, "lng") ? { lat: num(fd, "lat"), lng: num(fd, "lng"), accuracy: str(fd, "acc") ? num(fd, "acc") : Number.POSITIVE_INFINITY } : null;
  const where = checkLocation(ctx.company.branchGeo ?? [], { anywhere: ctx.employee.clockAnywhere, home: ctx.employee.location, pos });
  if (!where.ok) fail("/me/clock", where.message);
  const geo = where.checked && pos ? { ...pos, distance: where.distance, branch: where.branch } : null;
  const r = await clock(ctx.company, ctx.employee._id, "app", { geo });
  const t = r.at.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
  const at = geo ? ` at ${geo.branch}` : "";
  if (r.kind === "in") done("/me/clock", `Clocked in${at} at ${t}${r.late ? " (late)" : ""}.`);
  if (r.kind === "out") done("/me/clock", `Clocked out${at} at ${t}. ${hm(r.minutes)} today.`);
  fail("/me/clock", "You’ve already clocked in and out today.");
}
