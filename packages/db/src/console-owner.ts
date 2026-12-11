/**
 * Creates the first owner of the Glomac owner console, for a live database that was not seeded.
 *
 *   npm run console-owner -w @workforce/db -- --email you@theglomacgroup.com --name "Your Name"
 *
 * It prints an invitation link (valid for 7 days). Open it to set your password; no password is typed here.
 * It refuses if the console already has an active owner, so it can't be used to take over the console.
 */
import { randomToken } from "./auth.ts";
import { connect, disconnect } from "./connect.ts";
import { User } from "./models.ts";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? (process.argv[i + 1] ?? "").trim() : "";
}

async function main() {
  const email = arg("email").toLowerCase();
  const name = arg("name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) {
    throw new Error('Usage: npm run console-owner -w @workforce/db -- --email you@example.com --name "Your Name"');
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
    const base = (process.env.NEXT_PUBLIC_CONSOLE_URL ?? "http://localhost:3001").replace(/\/$/, "");
    console.log(`\nConsole owner ${name} <${email}> is ready.\nOpen this link within 7 days to set your password:\n\n  ${base}/invite/${token}\n`);
  } finally {
    await disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
