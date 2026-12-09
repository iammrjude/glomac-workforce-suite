"use server";

import { clock } from "@/lib/clock";
import { done, fail, mutCtx } from "@/lib/actions";
import { hm } from "@/lib/clock";

/** Clock in or out from the app. */
export async function clockMe() {
  const ctx = await mutCtx();
  if (!ctx.employee) fail("/me/clock", "Your account isn’t linked to a staff record. Ask HR.");
  const r = await clock(ctx.company._id, ctx.employee._id, "app", ctx.company.workStarts);
  const t = r.at.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
  if (r.kind === "in") done("/me/clock", `Clocked in at ${t}${r.diff > 15 ? " (late)" : ""}.`);
  if (r.kind === "out") done("/me/clock", `Clocked out at ${t}. ${hm(r.minutes)} today.`);
  fail("/me/clock", "You’ve already clocked in and out today.");
}
