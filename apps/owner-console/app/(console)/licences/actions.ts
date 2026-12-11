"use server";

import { randomInt } from "node:crypto";
import { Company, Licence, Plan, platformEvent } from "@workforce/db";
import { date, done, fail, log, mutCtx, num, str } from "@/lib/actions";
import { DAY, idOrNull } from "@/lib/data";

const CODE: Record<string, string> = { free: "FRE", small: "SML", medium: "MED", large: "LRG", enterprise: "ENT" };
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** WS-<plan>-<4 random>-<company tag>, e.g. WS-MED-3H8T-PHMS. */
function makeKey(plan: string, trial: boolean, tag: string) {
  const mid = Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join("");
  return `WS-${trial ? "TRL" : CODE[plan] ?? "STD"}-${mid}-${tag}`;
}

export async function issueLicence(fd: FormData) {
  const ctx = await mutCtx("licences");
  const back = "/licences/new";
  const c = await Company.findOne({ _id: idOrNull(str(fd, "companyId")), isGlomac: { $ne: true } }).lean();
  if (!c) fail(back, "Choose a company.");
  const planKey = str(fd, "planKey");
  const plan = await Plan.findOne({ key: planKey }).lean();
  if (!plan) fail(back, "Choose a plan.");
  const trial = str(fd, "kind") === "trial";
  const hosting = str(fd, "hosting") === "self" ? "self" : "cloud";
  const seats = num(fd, "seats");
  if (!(seats >= 1 && seats <= 100000)) fail(back, "Enter the number of seats (1 or more).");
  const servers = hosting === "self" ? num(fd, "servers") : 0;
  if (hosting === "self" && !(servers >= 1 && servers <= 50)) fail(back, "Enter how many servers (1 to 50).");
  const expiresAt = date(fd, "expiresAt");
  if (!expiresAt || expiresAt.getTime() < Date.now()) fail(back, "Choose an expiry date in the future.");
  const tag = (c.name.split(/\s+/)[0] ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 5) || "CO";
  let key = makeKey(planKey, trial, tag);
  for (let i = 0; i < 5 && (await Licence.exists({ key })); i++) key = makeKey(planKey, trial, tag);
  await Licence.create({ companyId: c._id, key, planKey, seats: Math.round(seats), hosting, servers: Math.round(servers), expiresAt, status: trial ? "trial" : "active", issuedBy: ctx.user.name });
  await log(ctx, "Issued licence key", `${key} · ${c.name}`, c._id);
  await platformEvent("licence", `Licence ${key} issued to ${c.name}`, c._id, ctx.user.name);
  done("/licences", `Key ${key} issued to ${c.name}.`);
}

export async function updateLicence(fd: FormData) {
  const ctx = await mutCtx("licences");
  const l = await Licence.findById(idOrNull(str(fd, "id")));
  if (!l) fail("/licences", "That key wasn’t found.");
  const back = `/licences/${l._id}`;
  const seats = num(fd, "seats"), servers = num(fd, "servers");
  const expiresAt = date(fd, "expiresAt");
  if (!(seats >= 1 && seats <= 100000)) fail(back, "Enter the number of seats (1 or more).");
  if (l.hosting === "self" && !(servers >= 1 && servers <= 50)) fail(back, "Enter how many servers (1 to 50).");
  if (!expiresAt) fail(back, "Choose an expiry date.");
  l.seats = Math.round(seats);
  if (l.hosting === "self") l.servers = Math.round(servers);
  l.expiresAt = expiresAt;
  if (l.status === "expired" && expiresAt.getTime() > Date.now()) l.status = "active";
  await l.save();
  await log(ctx, "Changed licence key", l.key, l.companyId);
  done("/licences", `${l.key} saved.`);
}

/** Add a year from the later of today and the current expiry. A trial key becomes a paid key. */
export async function renewLicence(fd: FormData) {
  const ctx = await mutCtx("licences");
  const l = await Licence.findById(idOrNull(str(fd, "id")));
  if (!l) fail("/licences", "That key wasn’t found.");
  if (l.status === "revoked") fail(`/licences/${l._id}`, "This key was revoked. Issue a new key instead.");
  const from = Math.max(Date.now(), l.expiresAt ? l.expiresAt.getTime() : 0);
  const to = new Date(from + 365 * DAY);
  l.expiresAt = to; l.status = "active";
  await l.save();
  const c = await Company.findById(l.companyId).select("name").lean();
  await log(ctx, "Renewed licence key", l.key, l.companyId);
  await platformEvent("licence", `Licence ${l.key} renewed for ${c?.name ?? "a company"}`, l.companyId, ctx.user.name);
  done("/licences", `${l.key} renewed to ${to.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" })}.`);
}

export async function revokeLicence(fd: FormData) {
  const ctx = await mutCtx("licences");
  const l = await Licence.findById(idOrNull(str(fd, "id")));
  if (!l) fail("/licences", "That key wasn’t found.");
  l.status = "revoked";
  await l.save();
  await log(ctx, "Revoked licence key", l.key, l.companyId);
  await platformEvent("licence", `Licence ${l.key} revoked`, l.companyId, ctx.user.name);
  done("/licences", `${l.key} revoked. Servers using it stop at their next check-in.`);
}
