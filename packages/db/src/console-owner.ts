// packages/db/src/console-owner.ts
/**
 * Sets up a live database that was not seeded.
 *
 *   npm run console-owner -w @workforce/db -- --email you@theglomacgroup.com --name "Your Name"
 *     Creates the first Console Owner of the owner console, and adds the default plans if they are missing.
 *     It prints an invitation link (valid for 7 days). Open it to set your password; no password is typed here.
 *     It refuses if the console already has an active owner, so it can't be used to take over the console.
 *
 *   npm run console-owner -w @workforce/db -- --plans-only
 *     Only adds the default plans that are missing (and updates plans that still have the first, unedited wording).
 *     Prices and edited plans are never changed: set real prices in the owner console, Plans and pricing.
 *
 *   npm run console-owner -w @workforce/db -- --glomac-workspace --owner-email md@theglomacgroup.com --owner-name "Full Name"
 *       [--hr-email hr@theglomacgroup.com --hr-name "Full Name"]
 *     Creates Glomac's own HR workspace (The Glomac Group, address "glomac"): never billed, all features on, cooperative on.
 *     The Company Owner is required: only they give the final payroll approval, choose deputies and invite another Company Owner.
 *     The HR Officer is optional; the Company Owner can also invite them later in Settings → Users.
 *     Each person gets a staff record and an invitation link (valid for 7 days) to set their own password.
 *     It refuses if Glomac's workspace already exists, or if an email is already used.
 */
import { randomToken } from "./auth.ts";
import { connect, disconnect } from "./connect.ts";
import { Company, Employee, MODULES, User } from "./models.ts";
import { ensurePlans } from "./plans.ts";
import { audit } from "./services.ts";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? (process.argv[i + 1] ?? "").trim() : "";
}

const plansLine = (r: { added: number; reworded: number }) =>
  `Plans: ${r.added} added${r.reworded ? `, ${r.reworded} updated to the new wording` : ""}${r.added || r.reworded ? "" : " (all 5 already there)"}. Set prices in the owner console → Plans and pricing.`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WEEK = 7 * 864e5;

/** Glomac's own workspace, with its Company Owner and (optionally) its HR Officer, each invited by link. */
async function glomacWorkspace() {
  const owner = { email: arg("owner-email").toLowerCase(), name: arg("owner-name") };
  const hr = { email: arg("hr-email").toLowerCase(), name: arg("hr-name") };
  const usage = 'Usage: npm run console-owner -w @workforce/db -- --glomac-workspace --owner-email md@theglomacgroup.com --owner-name "Full Name" [--hr-email hr@theglomacgroup.com --hr-name "Full Name"]';
  if (!EMAIL_RE.test(owner.email) || owner.name.length < 2) throw new Error(`The Company Owner's email and name are needed.\n${usage}`);
  const withHr = !!(hr.email || hr.name);
  if (withHr && (!EMAIL_RE.test(hr.email) || hr.name.length < 2)) throw new Error(`Give both --hr-email and --hr-name, or leave both out.\n${usage}`);
  if (withHr && hr.email === owner.email) throw new Error("The Company Owner and the HR Officer need different emails.");
  await connect();
  try {
    if (await Company.exists({ $or: [{ isGlomac: true }, { slug: "glomac" }] })) {
      throw new Error("Glomac's workspace already exists. Invite more people from it in Settings → Users.");
    }
    for (const p of withHr ? [owner, hr] : [owner]) {
      if (await User.exists({ email: p.email })) throw new Error(`${p.email} already has an account. Use a different email.`);
    }
    const company = await Company.create({
      name: "The Glomac Group", slug: "glomac", initials: "GL", industry: "Technology", isGlomac: true, planKey: "medium", status: "active",
      setupStep: 1, email: owner.email, customerSince: new Date(), modules: [...MODULES],
      colors: { primary: "#0F3B33", accent: "#1F7A70", highlight: "#F2C14E" },
    });
    const people: Array<{ email: string; name: string; role: "owner" | "hr"; title: string; staffNo: string }> = [
      { ...owner, role: "owner", title: "Managing Director", staffNo: "GL-0001" },
      ...(withHr ? [{ ...hr, role: "hr" as const, title: "HR Manager", staffNo: "GL-0002" }] : []),
    ];
    const base = (process.env.NEXT_PUBLIC_HR_URL ?? "http://localhost:3000").replace(/\/$/, "");
    const lines: string[] = [];
    for (const p of people) {
      const emp = await Employee.create({
        companyId: company._id, staffNo: p.staffNo, name: p.name, email: p.email, jobTitle: p.title, department: "Management", staffType: "full_time", startDate: new Date(),
      });
      const token = randomToken();
      await User.create({
        email: p.email, name: p.name, role: p.role, companyId: company._id, employeeId: emp._id,
        status: "invited", inviteToken: token, inviteExpires: new Date(Date.now() + WEEK), invitedBy: "Console setup",
      });
      lines.push(`${p.role === "owner" ? "Company Owner" : "HR Officer"}: ${p.name} <${p.email}>\n  ${base}/invite/${token}`);
    }
    await audit(company._id, "Console setup", "Created Glomac's workspace", people.map((p) => p.name).join(", "));
    console.log(`\nThe Glomac Group workspace is ready (never billed, cooperative on).\nEach person opens their own link within 7 days to set a password:\n\n${lines.join("\n\n")}\n\n` +
      `The Company Owner sees the setup steps on first sign-in. Job titles can be changed in People.${withHr ? "" : "\nInvite the HR Officer from Settings → Users."}\n`);
  } finally {
    await disconnect();
  }
}

async function main() {
  if (process.argv.includes("--glomac-workspace")) return glomacWorkspace();
  if (process.argv.includes("--plans-only")) {
    await connect();
    try {
      console.log(`\n${plansLine(await ensurePlans())}\n`);
    } finally {
      await disconnect();
    }
    return;
  }
  const email = arg("email").toLowerCase();
  const name = arg("name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) {
    throw new Error('Usage: npm run console-owner -w @workforce/db -- --email you@example.com --name "Your Name"   (or: -- --plans-only)');
  }
  await connect();
  try {
    if (await User.exists({ role: "glomac_admin", consoleRole: "owner", status: "active" })) {
      throw new Error("The console already has an active owner. Invite more people from Owner settings → Glomac team access.");
    }
    const taken = await User.findOne({ email }).select("role").lean();
    if (taken && taken.role !== "glomac_admin") throw new Error("That email is already used by a client workspace user. Use a different email.");
    const token = randomToken(24);
    await User.updateOne(
      { email },
      { $set: { email, name, role: "glomac_admin", consoleRole: "owner", status: "invited", inviteToken: token, inviteExpires: new Date(Date.now() + 7 * 864e5), failedLogins: 0 }, $unset: { lockedUntil: 1 } },
      { upsert: true },
    );
    const plans = await ensurePlans();
    const base = (process.env.NEXT_PUBLIC_CONSOLE_URL ?? "http://localhost:3001").replace(/\/$/, "");
    console.log(`\nConsole owner ${name} <${email}> is ready.\nOpen this link within 7 days to set your password:\n\n  ${base}/invite/${token}\n\n${plansLine(plans)}\n`);
  } finally {
    await disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
