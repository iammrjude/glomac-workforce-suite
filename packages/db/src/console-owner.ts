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
 */
import { randomToken } from "./auth.ts";
import { connect, disconnect } from "./connect.ts";
import { User } from "./models.ts";
import { ensurePlans } from "./plans.ts";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? (process.argv[i + 1] ?? "").trim() : "";
}

const plansLine = (r: { added: number; reworded: number }) =>
  `Plans: ${r.added} added${r.reworded ? `, ${r.reworded} updated to the new wording` : ""}${r.added || r.reworded ? "" : " (all 5 already there)"}. Set prices in the owner console → Plans and pricing.`;

async function main() {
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
