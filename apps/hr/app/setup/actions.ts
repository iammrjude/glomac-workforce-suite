"use server";

import { redirect } from "next/navigation";
import { Company, Employee, MODULES, nextStaffNo, STAFF_TYPES, User } from "@workforce/db";
import { bool, EMAIL_RE, fail, log, mutCtx, str, strs } from "@/lib/actions";
import { staffPrefix } from "@/lib/data";

const COLOR = /^#[0-9a-f]{6}$/i;
const list = (v: string) => [...new Set(v.split(/\r?\n|,/).map((x) => x.trim()).filter(Boolean))].slice(0, 60);

/** Save one step of the setup wizard (D1–D6) and go to the next. */
export async function saveStep(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr"]);
  const step = Number(str(fd, "step"));
  const back = `/setup/${step}`;
  const c = ctx.company._id;
  const set: Record<string, unknown> = {};
  if (step === 1) {
    const name = str(fd, "name").slice(0, 120);
    if (name.length < 2) fail(back, "Enter your company name.");
    Object.assign(set, { name, industry: str(fd, "industry"), size: str(fd, "size"), state: str(fd, "state") || "Lagos", address: str(fd, "address"), rcNumber: str(fd, "rcNumber"), tin: str(fd, "tin") });
  } else if (step === 2) {
    const colors = { primary: str(fd, "primary"), accent: str(fd, "accent"), highlight: str(fd, "highlight") };
    if (Object.values(colors).some((x) => !COLOR.test(x))) fail(back, "Choose a colour for each.");
    const initials = str(fd, "initials").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
    Object.assign(set, { colors, ...(initials ? { initials } : {}) });
  } else if (step === 3) {
    const departments = list(str(fd, "departments"));
    if (!departments.length) fail(back, "Add at least one department.");
    Object.assign(set, { departments, locations: list(str(fd, "locations")) });
  } else if (step === 4) {
    const types = strs(fd, "type").filter((t) => (STAFF_TYPES as readonly string[]).includes(t));
    if (!types.length) fail(back, "Tick at least one kind of worker.");
    set.staffTypes = types;
  } else if (step === 5) {
    set.modules = ["people", ...strs(fd, "m").filter((m) => (MODULES as readonly string[]).includes(m) && m !== "coop" && m !== "people"), ...(ctx.company.isGlomac && (ctx.company.modules ?? []).includes("coop") ? ["coop"] : [])];
  } else if (step === 6) {
    const name = str(fd, "name").slice(0, 120), email = str(fd, "email").toLowerCase();
    if (name.length < 2) fail(back, "Enter your full name.");
    if (!EMAIL_RE.test(email)) fail(back, "Enter a valid work email.");
    if (!bool(fd, "terms")) fail(back, "Agree to the terms to finish.");
    if (email !== ctx.user.email && (await User.exists({ email }))) fail(back, "Someone else already uses that email.");
    await User.updateOne({ _id: ctx.user._id }, { $set: { name, email } });
    if (ctx.employee) await Employee.updateOne({ _id: ctx.employee._id }, { $set: { name, email, jobTitle: str(fd, "jobTitle"), phone: str(fd, "phone") } });
    else {
      const emp = await Employee.create({ companyId: c, staffNo: await nextStaffNo(c, await staffPrefix(c, ctx.company.initials)), name, email, jobTitle: str(fd, "jobTitle"), phone: str(fd, "phone"), staffType: "full_time", department: (ctx.company.departments ?? [])[0] ?? "", startDate: new Date() });
      await User.updateOne({ _id: ctx.user._id }, { $set: { employeeId: emp._id } });
    }
    if (bool(fd, "twoFactor")) set["security.twoFactor"] = true;
    set.setupDone = true;
  } else fail("/setup/1", "Unknown step.");
  set.setupStep = Math.max(ctx.company.setupStep ?? 0, step);
  await Company.updateOne({ _id: c }, { $set: set });
  if (step === 6) {
    await log(ctx, "Finished workspace setup");
    redirect("/dashboard?ok=" + encodeURIComponent("Your workspace is ready. Next, bring in your people."));
  }
  redirect(`/setup/${step + 1}`);
}
