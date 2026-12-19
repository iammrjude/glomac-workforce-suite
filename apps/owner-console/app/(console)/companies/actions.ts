// apps/owner-console/app/(console)/companies/actions.ts
"use server";

import { Company, createCompanyWithOwner, Plan, platformEvent } from "@workforce/db";
import { bool, done, EMAIL_RE, fail, log, mutCtx, num, str, strs } from "@/lib/actions";
import { FEATURES } from "@/lib/company";
import { idOrNull } from "@/lib/data";
import { PLATFORM_BRAND, queueEmail, urls } from "@workforce/email";

const NG_STATES = ["Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"];

async function company(id: string) {
  const oid = idOrNull(id);
  const c = oid ? await Company.findOne({ _id: oid, isGlomac: { $ne: true } }) : null;
  if (!c) fail("/companies", "That company wasn’t found.");
  return c;
}

/** Add a client company and its owner. The owner gets an invitation link to set their password. */
export async function addCompany(fd: FormData) {
  const ctx = await mutCtx("companiesEdit");
  const back = "/companies/new";
  const name = str(fd, "name").slice(0, 120), owner = str(fd, "owner").slice(0, 120), email = str(fd, "email").toLowerCase();
  const planKey = str(fd, "plan"), state = str(fd, "state");
  if (name.length < 2) fail(back, "Enter the company’s name.");
  if (owner.length < 2) fail(back, "Enter the owner’s full name.");
  if (!EMAIL_RE.test(email)) fail(back, "Enter the owner’s email address.");
  const plan = await Plan.findOne({ key: planKey }).lean();
  if (!plan) fail(back, "Choose a plan.");
  if (state && !NG_STATES.includes(state)) fail(back, "Choose a state.");
  const trial = str(fd, "start") !== "active";
  const price = num(fd, "price");
  if (planKey === "enterprise" && !trial && !(price > 0)) fail(back, "Enter the agreed monthly price for this Enterprise contract.");
  let id = "", token = "";
  try {
    const r = await createCompanyWithOwner({ companyName: name, name: owner, email, phone: str(fd, "phone"), industry: str(fd, "industry"), quiet: true, size: `${plan.minPeople}–${plan.maxPeople > 9999 ? "+" : plan.maxPeople}` });
    id = String(r.company._id);
    token = r.inviteToken ?? "";
    await Company.updateOne({ _id: r.company._id }, { $set: {
      planKey, state: state || "Lagos", billing: str(fd, "billing") === "yearly" ? "yearly" : "monthly", customPrice: planKey === "enterprise" && price > 0 ? price : 0,
      // Paying from the start: the first invoice is made by the next daily billing run
      ...(trial ? {} : { status: "active", trialEndsAt: null, nextInvoiceAt: new Date() }),
    } });
  } catch (e) {
    fail(back, (e as Error).message);
  }
  await log(ctx, "Added client company", name, id);
  await platformEvent(trial ? "trial" : "company", trial ? `${name} started a trial (added by Glomac)` : `${name} joined on the ${plan.name} plan`, id, ctx.user.name);
  const sent = token ? await queueEmail({ to: email, kind: "workspace", platform: true, brand: PLATFORM_BRAND, companyId: id, dedupeKey: `workspace:${token}`, data: { first: owner.split(" ")[0], company: name, by: ctx.user.name, link: `${urls.hr()}/invite/${token}` } }, { now: true }) : null;
  done(`/companies/${id}`, sent?.sent ? `${name} added. ${owner.split(" ")[0]} has been emailed a link to set a password (it’s also below).` : `${name} added. Send ${owner.split(" ")[0]} the invitation link below.`);
}

/** Move a company to another plan or billing period. It applies from the next invoice. */
export async function changePlan(fd: FormData) {
  const ctx = await mutCtx("companiesEdit");
  const c = await company(str(fd, "id"));
  const back = `/companies/${c._id}/plan`;
  const plan = await Plan.findOne({ key: str(fd, "plan") }).lean();
  if (!plan) fail(back, "Choose a plan.");
  const price = num(fd, "price");
  if (plan.key === "enterprise" && !(price > 0)) fail(back, "Enter the agreed monthly price for Enterprise.");
  const before = (await Plan.findOne({ key: c.planKey }).lean())?.name ?? c.planKey;
  c.planKey = plan.key;
  c.billing = str(fd, "billing") === "yearly" ? "yearly" : "monthly";
  c.customPrice = plan.key === "enterprise" ? price : 0;
  if (c.status === "trial" && bool(fd, "endTrial")) { c.status = "active"; c.trialEndsAt = undefined; c.nextInvoiceAt ??= new Date(); }
  await c.save();
  await log(ctx, "Changed plan", `${before} → ${plan.name}`, c._id);
  if (before !== plan.name) await platformEvent("plan", `${c.name} moved from ${before} to ${plan.name}`, c._id, ctx.user.name);
  done(`/companies/${c._id}`, `${c.name} is now on the ${plan.name} plan, billed ${c.billing}. It applies from the next invoice.`);
}

/** Suspend a company (nobody can change anything; staff can still see their payslips), or bring it back. */
export async function setSuspended(fd: FormData) {
  const ctx = await mutCtx("companiesEdit");
  const c = await company(str(fd, "id"));
  const on = str(fd, "suspend") === "1";
  if (on && ctx.role !== "owner") fail(`/companies/${c._id}`, "Only the console owner can suspend a company.");
  c.status = on ? "suspended" : c.trialEndsAt && c.trialEndsAt.getTime() > Date.now() ? "trial" : "active";
  // Suspended by the Console Owner: paying an invoice doesn't lift it; only reactivating here does.
  c.lockReason = on ? "console" : "";
  await c.save();
  await log(ctx, on ? "Suspended workspace" : "Reactivated workspace", str(fd, "reason").slice(0, 200), c._id);
  await platformEvent("company", `${c.name} was ${on ? "suspended" : "reactivated"}`, c._id, ctx.user.name);
  done(`/companies/${c._id}`, on ? `${c.name} is suspended. Its people can sign in but can’t change anything.` : `${c.name} is active again.`);
}

/** Switch features on or off for a company. */
export async function saveFeatures(fd: FormData) {
  const ctx = await mutCtx("companiesEdit");
  const c = await company(str(fd, "id"));
  const on = new Set(strs(fd, "f"));
  const modules = new Set(c.modules ?? []), addOns = new Set(c.addOns ?? []);
  for (const f of FEATURES) {
    if (f.always) continue;
    const set = f.module ? modules : addOns, key = (f.module ?? f.addOn)!;
    if (on.has(f.key)) set.add(key); else set.delete(key);
  }
  c.modules = [...modules];
  c.addOns = [...addOns];
  await c.save();
  await log(ctx, "Changed features", FEATURES.filter((f) => f.always || on.has(f.key)).map((f) => f.label).join(", "), c._id);
  done(`/companies/${c._id}`, "Features saved. The company’s menu has been updated.");
}

export async function addNote(fd: FormData) {
  const ctx = await mutCtx("companies");
  const c = await company(str(fd, "id"));
  const text = str(fd, "text").slice(0, 500);
  const team = ["Sales", "Success", "Support", "Billing"].find((t) => t === str(fd, "team")) ?? "Sales";
  if (!text) fail(`/companies/${c._id}/notes`, "Write the note first.");
  c.consoleNotes.unshift({ text, team, by: ctx.user.name, at: new Date() });
  await c.save();
  done(`/companies/${c._id}`, "Note added.");
}

export async function deleteNote(fd: FormData) {
  const ctx = await mutCtx("companiesEdit");
  const c = await company(str(fd, "id"));
  const i = Number(str(fd, "i"));
  if (!Number.isInteger(i) || !c.consoleNotes[i]) fail(`/companies/${c._id}`, "That note wasn’t found.");
  c.consoleNotes.splice(i, 1);
  await c.save();
  await log(ctx, "Deleted a console note", "", c._id);
  done(`/companies/${c._id}`, "Note deleted.");
}
