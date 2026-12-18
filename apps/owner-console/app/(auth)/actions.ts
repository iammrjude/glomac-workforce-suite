// apps/owner-console/app/(auth)/actions.ts
"use server";

import { redirect } from "next/navigation";
import { audit, connect, User } from "@workforce/db";
import { hashPassword, needsRehash, verifyPassword } from "@workforce/db/auth";
import { homeFor, startSession, type ConsoleRole } from "@/lib/session";
import { EMAIL_RE, str } from "@/lib/actions";

export type AuthState = { error?: string; email?: string };
const MAX_TRIES = 5;
const LOCK_MINUTES = 15;

/** Sign in to the console. Only Glomac team accounts can; five wrong passwords lock the account for 15 minutes. */
export async function signIn(_: AuthState, fd: FormData): Promise<AuthState> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!EMAIL_RE.test(email)) return { error: "Enter your full Glomac email address.", email };
  if (!password) return { error: "Enter your password.", email };
  await connect();
  const user = await User.findOne({ email, role: "glomac_admin" });
  const wrong = { error: "That email and password don’t match a Glomac team account.", email };
  if (!user) return wrong;
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    return { error: `Too many wrong passwords. Try again after ${user.lockedUntil.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })}.`, email };
  }
  if (!user.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    user.failedLogins = (user.failedLogins ?? 0) + 1;
    if (user.failedLogins >= MAX_TRIES) { user.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 6e4); user.failedLogins = 0; }
    await user.save();
    return wrong;
  }
  if (user.status === "disabled") return { error: "This account has been turned off. Ask the console owner.", email };
  if (user.status === "invited") return { error: "Set your password from your invitation link first.", email };
  user.failedLogins = 0;
  user.lockedUntil = undefined;
  user.lastLoginAt = new Date();
  /* Upgrade an older password hash to today's stronger settings. */
  if (needsRehash(user.passwordHash)) user.passwordHash = await hashPassword(password);
  await user.save();
  await startSession({ uid: String(user._id), role: "glomac_admin", name: user.name, sv: user.sessionVersion ?? 0 });
  await audit(undefined, `${user.name} (Glomac)`, "Signed in to the owner console");
  redirect(homeFor((user.consoleRole ?? "owner") as ConsoleRole));
}

/** Accept a team invitation: set a password, then sign in. */
export async function acceptInvite(_: AuthState, fd: FormData): Promise<AuthState> {
  const token = str(fd, "token");
  const pw = String(fd.get("password") ?? "");
  const again = String(fd.get("confirm") ?? "");
  if (pw.length < 12 || !/[a-z]/i.test(pw) || !/\d/.test(pw) || !/[^a-z0-9]/i.test(pw)) return { error: "Use at least 12 characters with letters, numbers and a symbol." };
  if (pw !== again) return { error: "The two passwords don’t match." };
  await connect();
  const user = await User.findOne({ inviteToken: token, role: "glomac_admin" });
  if (!user || (user.inviteExpires && user.inviteExpires.getTime() < Date.now())) return { error: "This invitation has expired. Ask for a new one." };
  user.passwordHash = await hashPassword(pw);
  user.status = "active";
  user.inviteToken = undefined;
  user.inviteExpires = undefined;
  user.lastLoginAt = new Date();
  /* A new password signs this person out everywhere else. */
  user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  await user.save();
  await startSession({ uid: String(user._id), role: "glomac_admin", name: user.name, sv: user.sessionVersion });
  await audit(undefined, `${user.name} (Glomac)`, "Joined the owner console");
  redirect(homeFor((user.consoleRole ?? "owner") as ConsoleRole));
}
