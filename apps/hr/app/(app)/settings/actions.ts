// apps/hr/app/(app)/settings/actions.ts
"use server";

import { CertTemplate, ChecklistTemplate, clampRule, Company, LOCATION, createInvite, Employee, Invoice, MODULES, nextInvoiceNumber, Plan, platformEvent, platformSettings, ROLES, STAFF_TYPES, User, type Role } from "@workforce/db";
import { bool, done, EMAIL_RE, fail, log, mutCtx, num, str, strs } from "@/lib/actions";
import { idOrNull } from "@/lib/data";
import { hrLink, inviteEmail, sendQueuedSoon } from "@/lib/emails";
import { paystackReady, startPayment } from "@/lib/paystack";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/session";

const ADMIN = ["owner", "hr"] as const;
const COLOR = /^#[0-9a-f]{6}$/i;


/** Email an invitation to the people app (design P1). */
/** L1: company details and branding. */
export async function saveCompany(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const name = str(fd, "name").slice(0, 120);
  if (name.length < 2) fail("/settings/company", "Enter the company name.");
  const colors = { primary: str(fd, "primary"), accent: str(fd, "accent"), highlight: str(fd, "highlight") };
  for (const c of Object.values(colors)) if (c && !COLOR.test(c)) fail("/settings/company", "Colours must look like #14213D.");
  const email = str(fd, "email").toLowerCase();
  if (email && !EMAIL_RE.test(email)) fail("/settings/company", "That HR email doesn’t look right.");
  const initials = (str(fd, "initials") || name.split(/\s+/).map((w) => w[0]).join("")).replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
  await Company.updateOne({ _id: ctx.company._id }, { $set: {
    name, legalName: str(fd, "legalName"), industry: str(fd, "industry"), email, phone: str(fd, "phone"), website: str(fd, "website"), address: str(fd, "address"), state: str(fd, "state") || "Lagos",
    rcNumber: str(fd, "rcNumber"), tin: str(fd, "tin"), workStarts: str(fd, "workStarts") || "08:00", initials, certPrefix: str(fd, "certPrefix").toUpperCase().slice(0, 6),
    careersHeadline: str(fd, "careersHeadline").slice(0, 120), careersIntro: str(fd, "careersIntro").slice(0, 300), about: str(fd, "about").slice(0, 1500),
    colors: { primary: colors.primary || "#14213D", accent: colors.accent || "#1F7A70", highlight: colors.highlight || "#E9B949" },
  } });
  await log(ctx, "Changed company details");
  done("/settings/company", "Company details saved. Everyone sees the new branding straight away.");
}

/** Company rules: late after, overtime, payday and the kiosk photo check (Settings → Company → Work rules). */
export async function saveRules(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const n = (k: string) => Number(str(fd, k).replace(",", "."));
  const rules = {
    lateAfterMinutes: Math.round(clampRule("lateAfterMinutes", n("lateAfterMinutes"))),
    overtimeAfterHours: clampRule("overtimeAfterHours", n("overtimeAfterHours")),
    overtimeRate: Math.round(clampRule("overtimeRate", n("overtimeRate")) * 100) / 100,
    payday: str(fd, "paydayKind") === "last" ? 0 : Math.max(1, Math.round(clampRule("payday", n("payday")))),
    kioskPhoto: bool(fd, "kioskPhoto"),
    photoDays: Math.round(clampRule("photoDays", n("photoDays"))),
  };
  await Company.updateOne({ _id: ctx.company._id }, { $set: { rules } });
  await log(ctx, "Changed work rules", `late after ${rules.lateAfterMinutes} min · overtime after ${rules.overtimeAfterHours} h at ${rules.overtimeRate}× · payday ${rules.payday || "last working day"} · kiosk photo ${rules.kioskPhoto ? `on, kept ${rules.photoDays} days` : "off"}`);
  done("/settings/company#rules", "Work rules saved.");
}

/** Branch locations for the location check on phone clock-in (Settings → Company → Branch locations). Empty = no check. */
export async function saveBranchGeo(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const names = strs(fd, "branch");
  const out: Array<{ name: string; lat: number; lng: number; radius: number }> = [];
  for (const name of names) {
    const key = name.replace(/[^a-z0-9]/gi, "_");
    const lat = str(fd, `lat_${key}`), lng = str(fd, `lng_${key}`);
    if (!lat && !lng) continue;
    const la = Number(lat), lo = Number(lng);
    if (!(la >= -90 && la <= 90) || !(lo >= -180 && lo <= 180) || !lat || !lng) fail("/settings/company#branches", `Check the location for ${name}: latitude and longitude look like 6.4281 and 3.4219.`);
    const radius = Math.round(Math.min(LOCATION.maxRadius, Math.max(LOCATION.minRadius, Number(str(fd, `radius_${key}`)) || LOCATION.defaultRadius)));
    out.push({ name, lat: la, lng: lo, radius });
  }
  await Company.updateOne({ _id: ctx.company._id }, { $set: { branchGeo: out } });
  await log(ctx, "Changed branch locations", out.map((b) => `${b.name} (${b.radius} m)`).join(", ") || "none");
  done("/settings/company#branches", out.length ? `Location check is on for ${out.map((b) => b.name).join(", ")}.` : "No branch locations: phone clock-in has no location check.");
}

/** L2: departments and locations. */
export async function saveOrg(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const list = (k: string) => [...new Set(str(fd, k).split(/\r?\n/).map((x) => x.trim()).filter(Boolean))].slice(0, 60);
  const departments = list("departments"), locations = list("locations");
  if (!departments.length) fail("/settings/org", "Keep at least one department.");
  const renames = strs(fd, "from").map((f, i) => [f, strs(fd, "to")[i] ?? ""] as const).filter(([a, b]) => a && b && a !== b);
  for (const [from, to] of renames) await Employee.updateMany({ companyId: ctx.company._id, department: from }, { $set: { department: to } });
  await Company.updateOne({ _id: ctx.company._id }, { $set: { departments, locations } });
  await log(ctx, "Changed departments and locations");
  done("/settings/org", "Structure saved.");
}

export async function renameDepartment(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const from = str(fd, "from"), to = str(fd, "to").slice(0, 60);
  if (!to) fail("/settings/org", "Enter the new name.");
  const depts = (ctx.company.departments ?? []).map((d) => (d === from ? to : d));
  await Company.updateOne({ _id: ctx.company._id }, { $set: { departments: [...new Set(depts)] } });
  const r = await Employee.updateMany({ companyId: ctx.company._id, department: from }, { $set: { department: to } });
  await log(ctx, "Renamed department", `${from} → ${to}`);
  done("/settings/org", `${from} is now ${to}. ${r.modifiedCount} people moved.`);
}

/** L3 / M9: annual leave days for one staff type. */
export async function saveStaffType(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const t = str(fd, "type");
  if (!(STAFF_TYPES as readonly string[]).includes(t)) fail("/settings/staff-types", "Unknown staff type.");
  const days = Math.max(0, Math.min(60, num(fd, "annual")));
  await Company.updateOne({ _id: ctx.company._id }, { $set: { [`leaveByType.${t}`]: days } });
  await log(ctx, "Changed staff type", `${t}: ${days} days annual leave`);
  done("/settings/staff-types", "Staff type saved.");
}

/**
 * Payroll deputies: up to two people the Company Owner allows to give the final payroll approval in their place.
 * Only the Company Owner can choose them. They must be a Line Manager, HR Officer or Finance Officer with an active account.
 */
export async function saveDeputies(fd: FormData) {
  const ctx = await mutCtx(["owner"]);
  const ids = strs(fd, "deputy").map(idOrNull).filter((x): x is NonNullable<typeof x> => !!x);
  const uniq = [...new Map(ids.map((x) => [String(x), x])).values()];
  if (uniq.length > 2) fail("/settings/approval-chains", "Choose at most two deputies.");
  const ok = await User.find({ _id: { $in: uniq }, companyId: ctx.company._id, status: "active", role: { $in: ["manager", "hr", "finance"] } }).select("name").lean();
  if (ok.length !== uniq.length) fail("/settings/approval-chains", "Deputies must be a Line Manager, HR Officer or Finance Officer with an active account.");
  await Company.updateOne({ _id: ctx.company._id }, { $set: { payrollDeputies: ok.map((u) => u._id) } });
  await log(ctx, "Changed payroll deputies", ok.map((u) => u.name).join(", ") || "none");
  done("/settings/approval-chains", ok.length ? `${ok.map((u) => u.name).join(" and ")} can now give the final payroll approval in your place.` : "No deputies: only you can give the final payroll approval.");
}

/** L4: leave types. */
export async function saveLeaveTypes(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const names = strs(fd, "name");
  const types = names.map((name, i) => ({
    key: (strs(fd, "key")[i] || name.toLowerCase().replace(/ leave$/, "").replace(/[^a-z]+/g, "_")).slice(0, 20),
    name: name.slice(0, 40), days: Math.max(0, Math.min(365, Number(fd.getAll("days")[i]) || 0)), paid: fd.getAll("paid").map(String).includes(String(i)),
  })).filter((t) => t.name);
  if (!types.some((t) => t.key === "annual")) fail("/settings/leave", "Keep the annual leave type.");
  await Company.updateOne({ _id: ctx.company._id }, { $set: { leaveTypes: types } });
  await log(ctx, "Changed leave policies");
  done("/settings/leave", "Leave policies saved.");
}

/** L5: review criteria. */
export async function saveCriteria(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const list = [...new Set(str(fd, "criteria").split(/\r?\n/).map((x) => x.trim()).filter(Boolean))].slice(0, 12);
  if (list.length < 2) fail("/settings/reviews", "Add at least two things to rate.");
  await Company.updateOne({ _id: ctx.company._id }, { $set: { reviewCriteria: list } });
  done("/settings/reviews", "Review template saved. New reviews use it.");
}

/** L6: certificate templates. */
export async function saveCertTemplate(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const id = idOrNull(str(fd, "id"));
  const data = { name: str(fd, "name").slice(0, 80), heading: str(fd, "heading").slice(0, 80) || "Certificate of completion", body: str(fd, "body").slice(0, 500), signatory: str(fd, "signatory").slice(0, 120) };
  if (!data.name) fail("/settings/certificates", "Give the template a name.");
  if (id) await CertTemplate.updateOne({ _id: id, companyId: ctx.company._id }, { $set: data });
  else await CertTemplate.create({ ...data, companyId: ctx.company._id });
  done("/settings/certificates", "Template saved.");
}

/** L7: onboarding and offboarding checklist templates. One item per line: "Task | Who". */
export async function saveChecklistTemplate(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const id = idOrNull(str(fd, "id"));
  const items = str(fd, "items").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const [label, owner] = l.split("|").map((x) => x.trim()); return { label: label!.slice(0, 120), owner: (owner || "HR").slice(0, 40) }; }).slice(0, 30);
  const name = str(fd, "name").slice(0, 80);
  if (!name || !items.length) fail("/settings/checklists", "Give the checklist a name and at least one task.");
  const data = { name, kind: str(fd, "kind") === "offboarding" ? "offboarding" : "onboarding", items };
  if (id) await ChecklistTemplate.updateOne({ _id: id, companyId: ctx.company._id }, { $set: data });
  else await ChecklistTemplate.create({ ...data, companyId: ctx.company._id });
  done("/settings/checklists", "Checklist template saved.");
}

export async function deleteTemplate(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const id = idOrNull(str(fd, "id"));
  const kind = str(fd, "kind");
  if (id && kind === "cert") await CertTemplate.deleteOne({ _id: id, companyId: ctx.company._id });
  if (id && kind === "checklist") await ChecklistTemplate.deleteOne({ _id: id, companyId: ctx.company._id });
  done(kind === "cert" ? "/settings/certificates" : "/settings/checklists", "Template deleted.");
}

/** L8: change someone's monthly gross. */
export async function setGross(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const id = idOrNull(str(fd, "id"));
  const gross = num(fd, "gross");
  if (!id || gross < 0) fail("/settings/salary", "Check the amount.");
  const e = await Employee.findOneAndUpdate({ _id: id, companyId: ctx.company._id }, { $set: { monthlyGross: gross } }, { new: true });
  await log(ctx, "Changed pay", `${e?.name} · ₦${gross.toLocaleString("en-NG")}`);
  done("/settings/salary", `${e?.name}’s monthly gross is now ₦${gross.toLocaleString("en-NG")}. It applies from the next payroll run.`);
}

/** L9: change a user's role, or switch their access off and on. */
export async function updateUser(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const id = idOrNull(str(fd, "id"));
  const u = id ? await User.findOne({ _id: id, companyId: ctx.company._id }) : null;
  if (!u) fail("/settings/users", "That user wasn’t found.");
  if (String(u._id) === String(ctx.user._id)) fail("/settings/users", "You can’t change your own access here.");
  const role = str(fd, "role");
  if (role) {
    if (!(ROLES as readonly string[]).includes(role) || role === "glomac_admin") fail("/settings/users", "Choose a role.");
    if ((role === "owner" || u.role === "owner") && ctx.role !== "owner") fail("/settings/users", "Only the owner can change owner access.");
    u.role = role as Role;
  }
  const status = str(fd, "status");
  if (status === "disabled" || status === "active") {
    if (u.role === "owner" && ctx.role !== "owner") fail("/settings/users", "Only the owner can do that.");
    u.status = status === "active" && u.inviteToken ? "invited" : status;
  }
  await u.save();
  await log(ctx, role ? "Changed role" : status === "disabled" ? "Disabled user" : "Enabled user", `${u.name}${role ? ` → ${role}` : ""}`);
  done("/settings/users", role ? `${u.name} is now ${({ owner: "a Company Owner", hr: "an HR Officer", manager: "a Line Manager", finance: "a Finance Officer", employee: "a Staff Member", intern: "an Intern", auditor: "an Auditor" } as Record<string, string>)[role] ?? role}.` : status === "disabled" ? `${u.name} can no longer sign in.` : `${u.name} can sign in again.`);
}

/** M8: invite someone to the app. */
export async function inviteUser(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const email = str(fd, "email").toLowerCase(), name = str(fd, "name").slice(0, 120);
  const role = str(fd, "role") as Role;
  if (name.length < 2) fail("/settings/users/invite", "Enter their name.");
  if (!EMAIL_RE.test(email)) fail("/settings/users/invite", "Enter a valid email address.");
  if (!["hr", "manager", "finance", "employee", "intern", "auditor", ...(ctx.role === "owner" ? ["owner"] : [])].includes(role)) fail("/settings/users/invite", "Choose a role.");
  const emp = idOrNull(str(fd, "employeeId")) ?? (await Employee.findOne({ companyId: ctx.company._id, email }).select("_id").lean())?._id;
  let token = "";
  try {
    token = await createInvite(ctx.company._id, { name, email, role, employeeId: emp ?? undefined, invitedBy: ctx.user.name });
  } catch (e) {
    fail("/settings/users/invite", (e as Error).message);
  }
  const r = await inviteEmail(ctx.company, ctx.user.name, { name, email, role }, token, true);
  await log(ctx, "Invited user", `${name} · ${role}`);
  done("/settings/users", r.sent ? `Invitation emailed to ${name}. You can also copy their link from the list.` : `Invitation for ${name} created. Copy their link from the list.`);
}

/** Invite every staff member who has an email but no account. */
export async function inviteAll() {
  const ctx = await mutCtx([...ADMIN]);
  const linked = new Set((await User.find({ companyId: ctx.company._id }).select("employeeId email").lean()).flatMap((u) => [String(u.employeeId), u.email]));
  const staff = await Employee.find({ companyId: ctx.company._id, status: { $ne: "exited" }, email: { $ne: "" } }).lean();
  let n = 0;
  /* Invitations created earlier but never emailed (for example from an import): email them now. Already-emailed ones are skipped. */
  const pending = await User.find({ companyId: ctx.company._id, status: "invited", inviteToken: { $nin: [null, ""] }, inviteExpires: { $gt: new Date() }, role: { $ne: "owner" } }).select("name email role inviteToken").lean();
  for (const u of pending) {
    const r = await inviteEmail(ctx.company, ctx.user.name, { name: u.name ?? "", email: u.email, role: u.role }, u.inviteToken!, false);
    if (r.queued) n++;
  }
  for (const s of staff) {
    if (linked.has(String(s._id)) || linked.has(s.email ?? "")) continue;
    const role = ["intern", "nysc", "apprentice"].includes(s.staffType ?? "") ? "intern" : "employee";
    try {
      const t = await createInvite(ctx.company._id, { name: s.name, email: s.email ?? "", role, employeeId: s._id, invitedBy: ctx.user.name });
      // Many at once: queued, and sent in batches by the email worker
      await inviteEmail(ctx.company, ctx.user.name, { name: s.name, email: s.email ?? "", role }, t, false);
      n++;
    } catch { /* already has an account */ }
  }
  if (n) sendQueuedSoon();
  done("/settings/users", `${n} invitation${n === 1 ? "" : "s"} created and being emailed.`);
}

/** L10: switch modules on or off. */
export async function saveModules(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const on = strs(fd, "m").filter((m) => (MODULES as readonly string[]).includes(m) && (m !== "coop" || ctx.company.isGlomac));
  await Company.updateOne({ _id: ctx.company._id }, { $set: { modules: on } });
  await log(ctx, "Changed modules", on.join(", "));
  done("/settings/modules", "Modules saved. The menu has been updated for everyone.");
}

/** L11: ask Glomac to set up an integration. */
export async function requestIntegration(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const key = str(fd, "key").slice(0, 30);
  if (!key) fail("/settings/integrations", "Choose an integration.");
  if (key === "sms" || key === "whatsapp") fail("/settings/integrations", "SMS and WhatsApp are planned for a later release.");
  const on = (ctx.company.integrations ?? []).includes(key);
  await Company.updateOne({ _id: ctx.company._id }, on ? { $pull: { integrations: key } } : { $addToSet: { integrations: key } });
  await log(ctx, on ? "Cancelled integration request" : "Requested integration", key);
  done("/settings/integrations", on ? "Request cancelled." : "Request sent. The Glomac team will contact you to set it up.");
}

/** L12: security settings. */
export async function saveSecurity(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const hours = Math.max(1, Math.min(72, num(fd, "sessionHours") || 12));
  await Company.updateOne({ _id: ctx.company._id }, { $set: { security: { twoFactor: bool(fd, "twoFactor"), sessionHours: hours, allowGlomacSupport: bool(fd, "allowGlomacSupport") } } });
  await log(ctx, "Changed security settings", `session ${hours} h${bool(fd, "allowGlomacSupport") ? " · Glomac support allowed" : ""}`);
  done("/settings/security", "Security settings saved.");
}

/** N3: ask to move to another plan. Payments are not connected yet, so Glomac sends an invoice. */
export async function requestPlan(fd: FormData) {
  // Not mutCtx: choosing and paying for a plan must work while the workspace is read-only or suspended, because paying is how it reopens.
  const ctx = await getCtx();
  if (ctx.role !== "owner" && ctx.role !== "hr") redirect("/no-access");
  if (ctx.company.isGlomac) fail("/settings/billing", "Glomac’s own workspace is never billed.");
  const plan = await Plan.findOne({ key: str(fd, "plan"), active: true, priceMonthly: { $gt: 0 } }).lean();
  if (!plan) fail("/settings/billing", "Choose a plan.");
  // Only one plan request at a time: an earlier unpaid request is cancelled, so it can't be paid by mistake or chased later.
  const old = await Invoice.find({ companyId: ctx.company._id, kind: "plan_change", status: { $ne: "paid" }, void: { $ne: true } }).select("number").lean();
  if (old.length) {
    await Invoice.updateMany({ _id: { $in: old.map((i) => i._id) } }, { $set: { void: true } });
    await platformEvent("invoice", `${ctx.company.name}: earlier plan request ${old.map((i) => i.number).join(", ")} cancelled by a new request`, ctx.company._id, ctx.user.name);
  }
  const yearly = str(fd, "period") === "yearly";
  const amount = yearly ? plan.priceYearly : plan.priceMonthly;
  const settings = await platformSettings();
  const vatPct = settings.billing?.vatPercent ?? 7.5;
  const number = await nextInvoiceNumber();
  const now = new Date();
  const end = new Date(now); if (yearly) end.setUTCFullYear(end.getUTCFullYear() + 1); else end.setUTCMonth(end.getUTCMonth() + 1);
  end.setUTCDate(end.getUTCDate() - 1);
  await Invoice.create({
    companyId: ctx.company._id, number, period: `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`, planKey: plan.key, amount, vat: Math.round((amount * vatPct) / 100), status: "due",
    issuedAt: now, dueAt: new Date(now.getTime() + 7 * 864e5), method: str(fd, "method") === "paystack" ? "card" : str(fd, "method") || "transfer", periodStart: now, periodEnd: end,
    // Paying it switches the company to this plan (see the owner console's markPaid)
    kind: "plan_change", cycle: yearly ? "yearly" : "monthly",
    lines: [{ description: `${plan.name} plan`, detail: yearly ? "12 months, billed yearly" : `${plan.minPeople}–${plan.maxPeople} people`, qty: 1, price: amount }],
  });
  await platformEvent("plan", `${ctx.company.name} asked to move to the ${plan.name} plan (${yearly ? "yearly" : "monthly"}), invoice ${number}`, ctx.company._id, ctx.user.name);
  await log(ctx, "Requested plan change", `${plan.name} · ${yearly ? "yearly" : "monthly"} · ${number}`);
  /* Paying online straight away with Paystack (card, bank transfer or USSD). */
  if (str(fd, "method") === "paystack" && paystackReady()) {
    let url = "";
    try { url = await startPayment({ number, amount, vat: Math.round((amount * vatPct) / 100) }, ctx.user.email, hrLink("/settings/billing/paid")); } catch (e) { console.error("[paystack] start", e); }
    if (url) redirect(url);
    done(`/settings/billing/invoices/${number}`, "Invoice created, but we couldn’t reach Paystack just now. Use Pay now on the invoice in a minute, or pay by bank transfer.");
  }
  done(`/settings/billing/done?inv=${number}`, `Request sent for the ${plan.name} plan.`);
}

/** L6: certificate number prefix. */
export async function saveCertNumbering(fd: FormData) {
  const ctx = await mutCtx([...ADMIN]);
  const prefix = str(fd, "certPrefix").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 6);
  await Company.updateOne({ _id: ctx.company._id }, { $set: { certPrefix: prefix } });
  done("/settings/certificates", `New certificates will be numbered ${prefix || ctx.company.initials}-CRT-${new Date().getUTCFullYear()}-0001 onwards.`);
}
