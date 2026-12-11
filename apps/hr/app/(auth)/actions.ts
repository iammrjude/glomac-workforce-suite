"use server";

import { createHash, randomInt } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { audit, Company, connect, deviceFrom, Employee, SignInEvent, User } from "@workforce/db";
import { hashPassword, randomToken, verifyPassword } from "@workforce/db/auth";
import { homeFor, startSession } from "@/lib/session";
import { EMAIL_RE, str } from "@/lib/actions";

export type AuthState = { error?: string; values?: Record<string, string>; sent?: boolean; devCode?: string; devLink?: string; to?: string };

const OTP_COOKIE = "wfs_otp";
const showDev = () => process.env.NODE_ENV !== "production" || process.env.SHOW_DEV_LINKS === "1";
const appUrl = () => process.env.NEXT_PUBLIC_HR_URL ?? "http://localhost:3000";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Password rules from design D9: 10+ characters, letters and numbers, at least one symbol. */
export async function passwordProblem(pw: string): Promise<string | null> {
  if (pw.length < 10) return "Use at least 10 characters.";
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return "Use both letters and numbers.";
  if (!/[^a-z0-9]/i.test(pw)) return "Add at least one symbol, like ! or #.";
  return null;
}

async function finishSignIn(userId: string, remember: boolean) {
  const user = await User.findById(userId);
  if (!user || !user.companyId) throw new Error("No account");
  const company = await Company.findById(user.companyId).lean();
  user.lastLoginAt = new Date();
  user.otpHash = "";
  user.otpTries = 0;
  await user.save();
  const hours = remember ? 24 * 30 : company?.security?.sessionHours ?? 12;
  await startSession({ uid: String(user._id), role: user.role, cid: String(user.companyId), eid: user.employeeId ? String(user.employeeId) : undefined, name: user.name }, hours);
  await audit(user.companyId, user.name, "Signed in");
  // For the owner console's usage figures: who signs in, and from what kind of device
  await SignInEvent.create({ companyId: user.companyId, userId: user._id, employeeId: user.employeeId, device: deviceFrom((await headers()).get("user-agent")), at: new Date() }).catch(() => undefined);
  if (user.role === "owner" && company && !company.setupDone) return `/setup/${Math.min(6, Math.max(1, company.setupStep || 1))}`;
  return homeFor(user.role);
}

export async function signIn(_: AuthState, fd: FormData): Promise<AuthState> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const values = { email };
  if (!EMAIL_RE.test(email)) return { error: "Enter your full work email, like name@company.ng.", values };
  if (!password) return { error: "Enter your password.", values };
  await connect();
  const user = await User.findOne({ email });
  if (!user || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "That email and password don’t match. Check them, or reset your password.", values };
  }
  if (user.status === "disabled") return { error: "This account has been turned off. Ask your HR team.", values };
  if (user.status === "invited") return { error: "Activate your account from the invitation link first.", values };
  if (!user.companyId) return { error: "This account is for the Glomac console, not the HR app.", values };
  redirect(await finishSignIn(String(user._id), fd.get("remember") === "on"));
}

/** Send a one-time code to a phone number or email (designs M1, M2). */
export async function requestCode(_: AuthState, fd: FormData): Promise<AuthState> {
  const mode = str(fd, "mode") === "email" ? "email" : "phone";
  const raw = str(fd, "who");
  const values = { who: raw, mode };
  await connect();
  let user = null;
  if (mode === "email") {
    if (!EMAIL_RE.test(raw.toLowerCase())) return { error: "Enter your full work email.", values };
    user = await User.findOne({ email: raw.toLowerCase() });
  } else {
    const digits = raw.replace(/\D/g, "").replace(/^234/, "").replace(/^0/, "");
    if (digits.length < 10) return { error: "Enter the phone number HR has on file, like 0803 000 0000.", values };
    const emp = await Employee.findOne({ phone: { $regex: digits.slice(-10).split("").join("\\D*") + "$" } }).select("_id").lean();
    if (emp) user = await User.findOne({ employeeId: emp._id });
  }
  if (!user || user.status !== "active" || !user.companyId) {
    return { error: mode === "phone" ? "We can’t find that number. Ask HR to add it to your record." : "We can’t find an active account with that email.", values };
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  user.otpHash = sha(`${user._id}:${code}`);
  user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
  user.otpTries = 0;
  await user.save();
  // No SMS or email service is connected yet: the code is logged, and shown on screen while developing.
  console.info(`[sign-in code] ${user.email}: ${code}`);
  const jar = await cookies();
  jar.set(OTP_COOKIE, String(user._id), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 });
  const to = mode === "phone" ? `•••• ${raw.replace(/\D/g, "").slice(-4)}` : raw.replace(/^(.).*(@.*)$/, "$1•••$2");
  redirect(`/sign-in/code?to=${encodeURIComponent(to)}${showDev() ? `&dev=${code}` : ""}`);
}

export async function verifyCode(_: AuthState, fd: FormData): Promise<AuthState> {
  const code = str(fd, "code").replace(/\D/g, "");
  const jar = await cookies();
  const uid = jar.get(OTP_COOKIE)?.value;
  if (!uid) return { error: "That code has expired. Ask for a new one." };
  await connect();
  const user = await User.findById(uid);
  if (!user || !user.otpHash || !user.otpExpires || user.otpExpires < new Date()) return { error: "That code has expired. Ask for a new one." };
  if ((user.otpTries ?? 0) >= 5) return { error: "Too many wrong tries. Ask for a new code." };
  if (sha(`${user._id}:${code}`) !== user.otpHash) {
    user.otpTries = (user.otpTries ?? 0) + 1;
    await user.save();
    return { error: `That code isn’t right. ${5 - user.otpTries} tries left.` };
  }
  jar.delete(OTP_COOKIE);
  redirect(await finishSignIn(String(user._id), true));
}

export async function forgotPassword(_: AuthState, fd: FormData): Promise<AuthState> {
  const email = str(fd, "email").toLowerCase();
  if (!EMAIL_RE.test(email)) return { error: "Enter your full work email.", values: { email } };
  await connect();
  const user = await User.findOne({ email, status: "active" });
  let devLink: string | undefined;
  if (user) {
    user.resetToken = randomToken();
    user.resetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    const link = `${appUrl()}/reset-password/${user.resetToken}`;
    console.info(`[password reset] ${email}: ${link}`);
    if (showDev()) devLink = link;
  }
  // Same answer whether or not the email exists, so nobody can test which emails have accounts.
  return { sent: true, devLink, to: email };
}

export async function resetPassword(token: string, _: AuthState, fd: FormData): Promise<AuthState> {
  const pw = String(fd.get("password") ?? "");
  const again = String(fd.get("confirm") ?? "");
  const problem = await passwordProblem(pw);
  if (problem) return { error: problem };
  if (pw !== again) return { error: "The two passwords don’t match." };
  await connect();
  const user = await User.findOne({ resetToken: token, resetExpires: { $gt: new Date() } });
  if (!user) return { error: "This link has expired. Ask for a new one from the sign-in page." };
  user.passwordHash = await hashPassword(pw);
  user.resetToken = undefined;
  user.resetExpires = undefined;
  await user.save();
  await audit(user.companyId ?? undefined, user.name, "Changed password");
  redirect("/sign-in?ok=" + encodeURIComponent("Password saved. Sign in with your new password."));
}

export async function acceptInvite(token: string, _: AuthState, fd: FormData): Promise<AuthState> {
  const name = str(fd, "name");
  const pw = String(fd.get("password") ?? "");
  const values = { name };
  if (name.length < 2) return { error: "Enter your full name.", values };
  const problem = await passwordProblem(pw);
  if (problem) return { error: problem, values };
  await connect();
  const user = await User.findOne({ inviteToken: token, status: "invited", role: { $ne: "glomac_admin" }, companyId: { $ne: null } });
  if (!user) return { error: "This invitation has already been used or has expired.", values };
  if (user.inviteExpires && user.inviteExpires < new Date()) return { error: "This invitation has expired. Ask HR to send a new one.", values };
  user.name = name;
  user.passwordHash = await hashPassword(pw);
  user.status = "active";
  user.inviteToken = undefined;
  await user.save();
  if (user.employeeId) await Employee.updateOne({ _id: user.employeeId }, { $set: { name } });
  await audit(user.companyId ?? undefined, name, "Activated account");
  redirect(await finishSignIn(String(user._id), false));
}
