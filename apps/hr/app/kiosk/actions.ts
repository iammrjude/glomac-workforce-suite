// apps/hr/app/kiosk/actions.ts
"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Company, Employee, rulesOf } from "@workforce/db";
import { randomToken, verifyPassword } from "@workforce/db/auth";
import { log, mutCtx, str } from "@/lib/actions";
import { clock, photoFrom } from "@/lib/clock";
import { idOrNull } from "@/lib/data";
import { getKiosk, KIOSK_COOKIE, sha } from "@/lib/kiosk";

const TRIES = 3;

/** HR: turn this device into a clock-in tablet for one location. */
export async function startKiosk(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const location = str(fd, "location").slice(0, 80);
  const token = randomToken(32);
  const old = await getKiosk();
  if (old) await Company.updateOne({ _id: old.company._id }, { $pull: { kiosks: { tokenHash: old.hash } } });
  await Company.updateOne({ _id: ctx.company._id }, { $push: { kiosks: { tokenHash: sha(token), location, by: ctx.user.name, at: new Date() } } });
  (await cookies()).set(KIOSK_COOKIE, token, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/kiosk", maxAge: 365 * 864e2 });
  await log(ctx, "Set up a kiosk", location || "All locations");
  redirect("/kiosk");
}

/** HR: stop a kiosk (from settings) or this device. */
export async function stopKiosk(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const hash = str(fd, "hash");
  await Company.updateOne({ _id: ctx.company._id }, { $pull: { kiosks: { tokenHash: hash } } });
  await log(ctx, "Removed a kiosk");
  redirect("/attendance?ok=" + encodeURIComponent("Kiosk removed. That tablet can no longer clock people in."));
}

/** On the tablet: check the PIN, then clock in or out. */
export async function kioskClock(fd: FormData) {
  const k = await getKiosk();
  if (!k) redirect("/kiosk");
  const id = idOrNull(str(fd, "id"));
  const e = id ? await Employee.findOne({ _id: id, companyId: k.company._id, status: { $ne: "exited" } }) : null;
  if (!e) redirect("/kiosk");
  if ((e.kioskTries ?? 0) >= TRIES) redirect(`/kiosk/${e._id}?locked=1`);
  const pin = str(fd, "pin").replace(/\D/g, "");
  if (!e.kioskPin || !(pin.length === 4 && (await verifyPassword(pin, e.kioskPin)))) {
    e.kioskTries = (e.kioskTries ?? 0) + 1;
    await e.save();
    redirect(`/kiosk/${e._id}?${e.kioskTries >= TRIES ? "locked=1" : `wrong=${TRIES - e.kioskTries}`}`);
  }
  if (e.kioskTries) { e.kioskTries = 0; await e.save(); }
  /* Kiosk photo check (Settings → Company): the photo the tablet took, or null if the camera failed. */
  const photo = rulesOf(k.company).kioskPhoto ? photoFrom(str(fd, "photo")) : undefined;
  const r = await clock(k.company, e._id, "kiosk", { photo });
  const q = new URLSearchParams({ id: String(e._id), kind: r.kind, at: r.at.toISOString() });
  if (r.kind === "in") q.set("diff", String(r.diff));
  if (r.kind === "out") q.set("mins", String(r.minutes));
  redirect(`/kiosk/done?${q}`);
}
