// apps/hr/app/(app)/people/actions.ts
"use server";

import { randomInt } from "node:crypto";
import { Checklist, ChecklistTemplate, Company, createInvite, Employee, nextStaffNo, STAFF_TYPES, Task, User, type Role, type StaffType } from "@workforce/db";
import { hashPin } from "@workforce/db/auth";
import { bool, date, done, EMAIL_RE, fail, log, mutCtx, num, str } from "@/lib/actions";
import { idOrNull, staffPrefix } from "@/lib/data";
import { lagosDate } from "@workforce/email";
import { companyEmail, firstName, hrLink, inviteEmail, roleLabel, sendQueuedSoon } from "@/lib/emails";

type Fields = ReturnType<typeof fields>;

function fields(fd: FormData) {
  const first = str(fd, "firstName"), last = str(fd, "lastName");
  const manager = idOrNull(str(fd, "managerId"));
  return {
    name: str(fd, "name") || [first, last].filter(Boolean).join(" "),
    email: str(fd, "email").toLowerCase(), phone: str(fd, "phone"), staffType: str(fd, "staffType") as StaffType,
    jobTitle: str(fd, "jobTitle"), department: str(fd, "department"), location: str(fd, "location"),
    monthlyGross: num(fd, "monthlyGross"), startDate: date(fd, "startDate"), endDate: date(fd, "endDate"),
    managerId: manager ?? undefined,
    bankName: str(fd, "bankName"), pfa: str(fd, "pfa"),
    school: str(fd, "school"), course: str(fd, "course"), address: str(fd, "address"), emergencyContact: str(fd, "emergencyContact"),
    dateOfBirth: date(fd, "dateOfBirth"),
  };
}

function problem(f: Fields): string | null {
  if (f.name.length < 2) return "Enter the person’s first and last name.";
  if (f.email && !EMAIL_RE.test(f.email)) return "That email address doesn’t look right.";
  if (!(STAFF_TYPES as readonly string[]).includes(f.staffType)) return "Choose a staff type.";
  if (!f.department) return "Choose a department.";
  if (!f.jobTitle) return "Enter a job title.";
  if (f.monthlyGross < 0) return "Monthly pay can’t be negative.";
  if (f.endDate && f.startDate && f.endDate < f.startDate) return "The end date can’t be before the start date.";
  return null;
}

/** Values to put back in the form after an error. */
const keep = (fd: FormData) => new URLSearchParams(Array.from(fd.entries()).filter(([k, v]) => typeof v === "string" && !k.startsWith("$") && k !== "accountNumber") as Array<[string, string]>).toString();

/** M1: add one person. */
export async function createEmployee(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const f = fields(fd);
  const err = problem(f);
  if (err) fail(`/people/new?${keep(fd)}`, err);
  if (f.email && (await Employee.exists({ companyId: ctx.company._id, email: f.email }))) fail(`/people/new?${keep(fd)}`, "Someone in your company already uses that email.");
  const prefix = await staffPrefix(ctx.company._id, ctx.company.initials);
  const staffNo = await nextStaffNo(ctx.company._id, prefix);
  const acct = str(fd, "accountNumber").replace(/\D/g, "");
  const emp = await Employee.create({ ...f, accountLast4: acct.slice(-4), companyId: ctx.company._id, staffNo, status: f.staffType === "full_time" ? "probation" : "active", startDate: f.startDate ?? new Date() });
  const tpl = await ChecklistTemplate.findOne({ companyId: ctx.company._id, kind: "onboarding", name: ["intern", "nysc"].includes(f.staffType) ? /intern|nysc/i : { $not: /intern|nysc/i } }).lean();
  if (tpl) await Checklist.create({ companyId: ctx.company._id, employeeId: emp._id, name: tpl.name, items: (tpl.items ?? []).map((i) => ({ label: i.label, owner: i.owner, done: false })) });
  let msg = `${f.name} added as ${staffNo}.`;
  if (bool(fd, "invite") && f.email) {
    try {
      const role: Role = ["intern", "nysc", "apprentice"].includes(f.staffType) ? "intern" : "employee";
      const token = await createInvite(ctx.company._id, { name: f.name, email: f.email, role, employeeId: emp._id, invitedBy: ctx.user.name });
      const r = await companyEmail(ctx.company, f.email, "invite", { first: firstName(f.name), by: ctx.user.name, role: roleLabel(role), expires: lagosDate(Date.now() + 7 * 864e5, true), link: hrLink(`/invite/${token}`) }, { now: true, dedupeKey: `invite:${token}` });
      msg += r.sent ? " Their app invitation has been emailed to them." : " Their app invitation link is on their profile.";
    } catch (e) {
      msg += ` Invitation not created: ${(e as Error).message}`;
    }
  }
  await log(ctx, "Added employee", f.name);
  if (str(fd, "next") === "another") done("/people/new", msg);
  done(`/people/${emp._id}`, msg);
}

/** M2: save changes to someone's record. */
export async function updateEmployee(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  if (!id) fail("/people", "That person wasn’t found.");
  const f = fields(fd);
  const err = problem(f);
  if (err) fail(`/people/${id}/edit`, err);
  if (f.managerId && String(f.managerId) === String(id)) fail(`/people/${id}/edit`, "Someone can’t report to themselves.");
  const status = str(fd, "status");
  const acct = str(fd, "accountNumber").replace(/\D/g, "");
  const res = await Employee.updateOne({ _id: id, companyId: ctx.company._id }, {
    $set: { ...f, clockAnywhere: bool(fd, "clockAnywhere"), ...(acct ? { accountLast4: acct.slice(-4) } : {}), ...(["active", "on_leave", "probation", "exited"].includes(status) ? { status } : {}) },
    ...(f.managerId ? {} : { $unset: { managerId: 1 } }),
  });
  if (!res.matchedCount) fail("/people", "That person wasn’t found.");
  if (status === "exited") await User.updateOne({ employeeId: id, companyId: ctx.company._id, role: { $ne: "owner" } }, { $set: { status: "disabled" } });
  await log(ctx, "Edited employee", f.name);
  done(`/people/${id}`, "Changes saved.");
}

/** Create an app invitation for someone already on the staff list. */
export async function inviteToApp(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  const emp = id ? await Employee.findOne({ _id: id, companyId: ctx.company._id }).lean() : null;
  if (!emp) fail("/people", "That person wasn’t found.");
  if (!emp.email) fail(`/people/${id}`, "Add an email address first.");
  const role = (str(fd, "role") || (["intern", "nysc", "apprentice"].includes(emp.staffType ?? "") ? "intern" : "employee")) as Role;
  if (!["employee", "intern", "manager", "finance", "hr", "auditor"].includes(role)) fail(`/people/${id}`, "Choose a role.");
  let token = "";
  try {
    token = await createInvite(ctx.company._id, { name: emp.name, email: emp.email, role, employeeId: emp._id, invitedBy: ctx.user.name });
  } catch (e) {
    fail(`/people/${id}`, (e as Error).message);
  }
  const r = await companyEmail(ctx.company, emp.email, "invite", { first: firstName(emp.name), by: ctx.user.name, role: roleLabel(role), expires: lagosDate(Date.now() + 7 * 864e5, true), link: hrLink(`/invite/${token}`) }, { now: true, dedupeKey: `invite:${token}` });
  await log(ctx, "Invited to app", emp.name);
  done(`/people/${id}`, r.sent ? `Invitation emailed to ${emp.email}. The link is also on this page.` : "Invitation created. Copy the link on this page and send it to them.");
}

export async function removeAppAccess(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  if (!id) fail("/people", "That person wasn’t found.");
  await User.updateOne({ employeeId: id, companyId: ctx.company._id, role: { $ne: "owner" } }, { $set: { status: "disabled" } });
  await log(ctx, "Switched off app access", String(id));
  done(`/people/${id}`, "App access switched off.");
}

/** Give someone a new 4-digit kiosk PIN. It is shown once, then only stored scrambled. */
export async function resetPin(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id"));
  if (!id) fail("/people", "That person wasn’t found.");
  const pin = String(randomInt(1000, 10000));
  await Employee.updateOne({ _id: id, companyId: ctx.company._id }, { $set: { kioskPin: await hashPin(pin), kioskTries: 0 } });
  await log(ctx, "Reset kiosk PIN", String(id));
  done(`/people/${id}`, `New kiosk PIN: ${pin}. Give it to them now — it won’t be shown again.`);
}

/** E5: change who someone reports to. */
export async function setManager(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const id = idOrNull(str(fd, "id")), managerId = idOrNull(str(fd, "managerId"));
  const back = str(fd, "back").startsWith("/") ? str(fd, "back") : "/reporting-lines";
  if (!id) fail(back, "Choose a person.");
  if (managerId && String(id) === String(managerId)) fail(back, "Someone can’t report to themselves.");
  // Stop loops: the new manager must not report (directly or indirectly) to this person.
  let cur = managerId;
  for (let i = 0; cur && i < 50; i++) {
    if (String(cur) === String(id)) fail(back, "That would make a loop in the reporting lines.");
    cur = (await Employee.findById(cur).select("managerId").lean())?.managerId ?? null;
  }
  await Employee.updateOne({ _id: id, companyId: ctx.company._id }, managerId ? { $set: { managerId } } : { $unset: { managerId: 1 } });
  await log(ctx, "Changed reporting line", String(id));
  done(back, "Reporting line updated.");
}

/** E3: add or update people from the checked import rows (sent as JSON by the import page). */
export async function importEmployees(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  let rows: Array<Record<string, string>> = [];
  try {
    rows = JSON.parse(str(fd, "rows"));
  } catch {
    fail("/people/import", "The import data was damaged. Upload the file again.");
  }
  if (!Array.isArray(rows) || !rows.length) fail("/people/import", "There are no rows to import.");
  if (rows.length > 2000) fail("/people/import", "Import up to 2,000 people at a time.");
  const prefix = await staffPrefix(ctx.company._id, ctx.company.initials);
  const invite = bool(fd, "invite");
  let added = 0, updated = 0, invited = 0;
  for (const r of rows) {
    const staffType = ((STAFF_TYPES as readonly string[]).includes(r.staffType ?? "") ? r.staffType : "full_time") as StaffType;
    const email = (r.email ?? "").toLowerCase().trim();
    const rec = {
      name: (r.name ?? "").trim().slice(0, 120), email: EMAIL_RE.test(email) ? email : "", phone: (r.phone ?? "").trim().slice(0, 30), staffType,
      jobTitle: (r.jobTitle ?? "").trim().slice(0, 120), department: (r.department ?? "").trim().slice(0, 80),
      monthlyGross: Math.max(0, Number(String(r.monthlyGross ?? "").replace(/[₦,\s]/g, "")) || 0),
      startDate: r.startDate && !Number.isNaN(new Date(r.startDate).getTime()) ? new Date(r.startDate) : undefined,
    };
    if (rec.name.length < 2) continue;
    const existing = rec.email ? await Employee.findOne({ companyId: ctx.company._id, email: rec.email }) : null;
    if (existing) {
      existing.set(Object.fromEntries(Object.entries(rec).filter(([, v]) => v !== "" && v !== undefined && v !== 0)));
      await existing.save();
      updated++;
      continue;
    }
    const emp = await Employee.create({ ...rec, companyId: ctx.company._id, staffNo: await nextStaffNo(ctx.company._id, prefix), startDate: rec.startDate ?? new Date() });
    added++;
    if (invite && rec.email && !(await User.exists({ email: rec.email }))) {
      const role = ["intern", "nysc", "apprentice"].includes(staffType) ? "intern" : "employee";
      const token = await createInvite(ctx.company._id, { name: rec.name, email: rec.email, role, employeeId: emp._id, invitedBy: ctx.user.name });
      /* Queued, then sent in batches by the email worker (the first batch goes out as soon as this page answers). */
      await inviteEmail(ctx.company, ctx.user.name, { name: rec.name, email: rec.email, role }, token, false);
      invited++;
    }
  }
  const depts = [...new Set(rows.map((r) => (r.department ?? "").trim()).filter(Boolean))];
  const missing = depts.filter((d) => !(ctx.company.departments ?? []).includes(d));
  if (missing.length) await Company.updateOne({ _id: ctx.company._id }, { $addToSet: { departments: { $each: missing } } });
  if (invited) sendQueuedSoon();
  await log(ctx, "Imported employees", `${added} added, ${updated} updated${invited ? `, ${invited} invited` : ""}`);
  done("/people", `${added} added and ${updated} updated${invited ? `. ${invited} invitation${invited === 1 ? " is" : "s are"} being emailed` : ""}.`);
}

/** E7: tick an onboarding or offboarding item. */
export async function toggleChecklistItem(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const id = idOrNull(str(fd, "id"));
  const i = Number(str(fd, "i"));
  const list = id ? await Checklist.findOne({ _id: id, companyId: ctx.company._id }) : null;
  const back = str(fd, "back").startsWith("/") ? str(fd, "back") : "/onboarding";
  if (!list || !list.items[i]) fail(back, "That checklist item wasn’t found.");
  list.items[i]!.done = !list.items[i]!.done;
  await list.save();
  done(back, list.items[i]!.done ? "Item ticked." : "Item unticked.");
}

/** E7: start a checklist for someone from a template. */
export async function startChecklist(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const emp = idOrNull(str(fd, "employeeId"));
  const tpl = idOrNull(str(fd, "templateId"));
  const t = tpl ? await ChecklistTemplate.findOne({ _id: tpl, companyId: ctx.company._id }).lean() : null;
  const e = emp ? await Employee.findOne({ _id: emp, companyId: ctx.company._id }).select("name").lean() : null;
  if (!t || !e) fail("/onboarding", "Choose a person and a checklist.");
  await Checklist.create({ companyId: ctx.company._id, employeeId: e._id, name: t.name, items: (t.items ?? []).map((x) => ({ label: x.label, owner: x.owner, done: false })) });
  const mine = (t.items ?? []).filter((x) => /employee|new starter|leaver/i.test(x.owner ?? ""));
  for (const x of mine) await Task.create({ companyId: ctx.company._id, employeeId: e._id, title: x.label, source: t.name });
  await log(ctx, "Started checklist", `${t.name} · ${e.name}`);
  done("/onboarding", `${t.name} started for ${e.name}.`);
}
