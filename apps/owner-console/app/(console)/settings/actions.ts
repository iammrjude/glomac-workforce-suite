// apps/owner-console/app/(console)/settings/actions.ts
"use server";

import { randomBytes } from "node:crypto";
import { platformEvent, PlatformSettings, platformSettings, User } from "@workforce/db";
import { bool, done, EMAIL_RE, fail, log, mutCtx, num, str } from "@/lib/actions";
import { DAY, idOrNull } from "@/lib/data";
import { PLATFORM_BRAND, queueEmail, urls } from "@workforce/email";

/** Shown on every invoice and on the website. */
export async function saveBusiness(fd: FormData) {
  const ctx = await mutCtx("settings");
  const v = (k: string, max = 120) => str(fd, k).slice(0, max);
  const salesEmail = v("salesEmail").toLowerCase();
  if (!v("company") || !v("product")) fail("/settings", "Company and product name are required.");
  if (!EMAIL_RE.test(salesEmail)) fail("/settings", "Enter a valid sales email.");
  await PlatformSettings.updateOne({ key: "platform" }, { $set: {
    "business.company": v("company"), "business.product": v("product"), "business.salesEmail": salesEmail, "business.phone": v("phone", 40),
    "business.rcNumber": v("rcNumber", 40), "business.tin": v("tin", 40), "business.bankAccount": v("bankAccount", 160), "business.address": v("address", 200),
  } }, { upsert: true });
  await log(ctx, "Changed business details");
  done("/settings", "Business details saved. New invoices show them.");
}

export async function saveBilling(fd: FormData) {
  const ctx = await mutCtx("settings");
  const back = "/settings/billing";
  const vat = num(fd, "vatPercent"), ro = num(fd, "readOnlyAfterDays"), sus = num(fd, "suspendAfterDays");
  if (!(vat >= 0 && vat <= 50)) fail(back, "VAT must be between 0 and 50%.");
  if (!(ro >= 1 && ro <= 365) || !(sus > ro && sus <= 730)) fail(back, "Suspension must come after read-only (both in days).");
  const days = str(fd, "reminderDays").split(/[^\d]+/).filter(Boolean).map(Number).filter((d) => d >= 1 && d <= 120);
  const reminderDays = [...new Set(days)].sort((a, b) => a - b).slice(0, 6);
  if (!reminderDays.length) fail(back, "Add at least one reminder day, for example 3, 7, 14.");
  await PlatformSettings.updateOne({ key: "platform" }, { $set: {
    "billing.vatPercent": vat, "billing.terms": str(fd, "terms").slice(0, 60) || "Due on issue", "billing.readOnlyAfterDays": Math.round(ro), "billing.suspendAfterDays": Math.round(sus),
    "billing.reminderDays": reminderDays, "billing.autoReminders": bool(fd, "autoReminders"), "billing.cardFee": str(fd, "cardFee").slice(0, 60),
  } }, { upsert: true });
  await log(ctx, "Changed billing rules", `VAT ${vat}%, read-only after ${ro} days, suspend after ${sus} days`);
  done("/settings", "Billing rules saved.");
}

/** Email a console invitation (the link is also shown on the team member's page). */
async function emailInvite(u: { email: string; name: string; consoleRole?: string | null; inviteToken?: string | null }, by: string) {
  if (!u.inviteToken) return { sent: false };
  const role = { owner: "an owner (full access)", sales: "sales (client companies and invoices)", support: "support" }[u.consoleRole ?? ""] ?? "a team member";
  return queueEmail({ to: u.email, kind: "console_invite", platform: true, brand: PLATFORM_BRAND, dedupeKey: `console-invite:${u.inviteToken}`, data: { first: u.name.split(" ")[0], by, role, link: `${urls.console()}/invite/${u.inviteToken}` } }, { now: true });
}

const ROLES = ["owner", "sales", "support"] as const;
const role = (fd: FormData) => (ROLES as readonly string[]).includes(str(fd, "consoleRole")) ? (str(fd, "consoleRole") as (typeof ROLES)[number]) : null;

/** Adds a Glomac team member and emails them an invitation link (also shown on their page). */
export async function inviteMember(fd: FormData) {
  const ctx = await mutCtx("settings");
  const back = "/settings/team/new";
  const name = str(fd, "name").slice(0, 80), email = str(fd, "email").toLowerCase().slice(0, 120), r = role(fd);
  if (!name) fail(back, "Enter their name.");
  if (!EMAIL_RE.test(email)) fail(back, "Enter a valid email.");
  if (!r) fail(back, "Choose what they can do.");
  if (await User.exists({ email })) fail(back, "Someone already uses that email (in the console or a client workspace).");
  const u = await User.create({ name, email, role: "glomac_admin", consoleRole: r, status: "invited", inviteToken: randomBytes(24).toString("hex"), inviteExpires: new Date(Date.now() + 7 * DAY), invitedBy: ctx.user.name });
  await log(ctx, "Invited Glomac team member", `${name} (${email}) · ${r}`);
  await platformEvent("settings", `${name} was invited to the owner console`, null, ctx.user.name);
  const mail = await emailInvite(u, ctx.user.name);
  done(`/settings/team/${u._id}`, mail.sent ? `Invitation emailed to ${name}. The link is also below.` : "Invitation made. Copy the link and send it to them.");
}

async function owners() {
  return User.countDocuments({ role: "glomac_admin", consoleRole: "owner", status: "active" });
}

export async function updateMember(fd: FormData) {
  const ctx = await mutCtx("settings");
  const u = await User.findOne({ _id: idOrNull(str(fd, "id")), role: "glomac_admin" });
  if (!u) fail("/settings", "That person wasn’t found.");
  const back = `/settings/team/${u._id}`;
  const r = role(fd);
  if (!r) fail(back, "Choose what they can do.");
  const self = String(u._id) === String(ctx.user._id);
  if (self && r !== "owner") fail(back, "You can’t take owner access away from yourself.");
  if (u.consoleRole === "owner" && r !== "owner" && u.status === "active" && (await owners()) <= 1) fail(back, "Keep at least one owner.");
  u.consoleRole = r;
  u.name = str(fd, "name").slice(0, 80) || u.name;
  await u.save();
  await log(ctx, "Changed Glomac team member", `${u.name} · ${r}`);
  done("/settings", `${u.name} saved.`);
}

export async function setMemberActive(fd: FormData) {
  const ctx = await mutCtx("settings");
  const u = await User.findOne({ _id: idOrNull(str(fd, "id")), role: "glomac_admin" });
  if (!u) fail("/settings", "That person wasn’t found.");
  const on = str(fd, "on") === "1";
  if (!on) {
    if (String(u._id) === String(ctx.user._id)) fail(`/settings/team/${u._id}`, "You can’t turn off your own access.");
    if (u.consoleRole === "owner" && u.status === "active" && (await owners()) <= 1) fail(`/settings/team/${u._id}`, "Keep at least one owner.");
    u.status = "disabled"; u.inviteToken = undefined; u.sessionVersion = (u.sessionVersion ?? 0) + 1;
  } else {
    u.status = u.passwordHash ? "active" : "invited";
    if (!u.passwordHash) { u.inviteToken = randomBytes(24).toString("hex"); u.inviteExpires = new Date(Date.now() + 7 * DAY); }
  }
  await u.save();
  if (on && !u.passwordHash) await emailInvite(u, ctx.user.name);
  await log(ctx, on ? "Turned on console access" : "Turned off console access", u.name);
  done(on && !u.passwordHash ? `/settings/team/${u._id}` : "/settings", on ? `${u.name} can use the console again.` : `${u.name} can no longer sign in to the console.`);
}

export async function newInviteLink(fd: FormData) {
  const ctx = await mutCtx("settings");
  const u = await User.findOne({ _id: idOrNull(str(fd, "id")), role: "glomac_admin", status: "invited" });
  if (!u) fail("/settings", "That invitation wasn’t found.");
  u.inviteToken = randomBytes(24).toString("hex"); u.inviteExpires = new Date(Date.now() + 7 * DAY);
  await u.save();
  await log(ctx, "Made a new console invitation link", u.name);
  const r = await emailInvite(u, ctx.user.name);
  done(`/settings/team/${u._id}`, r.sent ? "New link made and emailed. The old one no longer works." : "New link made. The old one no longer works.");
}

const DOCS = ["terms", "privacy", "dpa"];
export async function saveLegal(fd: FormData) {
  const ctx = await mutCtx("settings");
  const doc = str(fd, "doc");
  const back = `/settings/legal/${doc}`;
  const url = str(fd, "url").slice(0, 200);
  const okUrl = (u: string) => !u || u.startsWith("/") || /^https:\/\/[^\s]+$/i.test(u);
  if (!okUrl(url)) fail(back, "Use a full https:// link, or a path on the website such as /terms.");
  if (doc === "status") {
    await PlatformSettings.updateOne({ key: "platform" }, { $set: { statusPage: url } }, { upsert: true });
    await log(ctx, "Changed status page link", url);
    done("/settings", "Status page link saved.");
  }
  if (!DOCS.includes(doc)) fail("/settings", "Unknown document.");
  const version = str(fd, "version").slice(0, 20);
  if (!version) fail(back, "Enter a version, for example 2026-11.");
  const s = await platformSettings();
  const list = (s.legal ?? []).map((l) => ({ key: l.key, name: l.name, version: l.version, url: l.url }));
  const i = list.findIndex((l) => l.key === doc);
  if (i < 0) fail("/settings", "Unknown document.");
  list[i] = { ...list[i]!, version, url: url || list[i]!.url };
  await PlatformSettings.updateOne({ key: "platform" }, { $set: { legal: list } }, { upsert: true });
  await log(ctx, "Changed legal document", `${list[i]!.name} → ${version}`);
  await platformEvent("settings", `${list[i]!.name} updated to version ${version}`, null, ctx.user.name);
  done("/settings", `${list[i]!.name} saved.`);
}
