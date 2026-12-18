// apps/website/app/(signup)/sign-up/actions.ts
"use server";

import { redirect } from "next/navigation";
import { Company, createCompanyWithOwner, EmailJob, User } from "@workforce/db";
import { emailEnabled, PLATFORM_BRAND, queueEmail, urls } from "@workforce/email";
import { EMAIL_RE, db, str } from "@/lib/db";
import { spamProblem } from "@/lib/spam";

export type SignUpState = { error?: string; values?: Record<string, string> };

const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
const confirmLink = (token: string) => `${urls.hr()}/invite/${token}`;
/** Links are shown on the page only on test sites, and only while email isn't really being sent. */
const showLink = () => !emailEnabled() && process.env.NODE_ENV !== "production";

export async function signUp(_prev: SignUpState, fd: FormData): Promise<SignUpState> {
  const values = Object.fromEntries(["name", "email", "company", "size", "phone", "slug"].map((k) => [k, str(fd, k, 120)]));
  // Same rule as the form: lower-case, and anything that isn't a letter or number becomes one dash.
  values.slug = (values.slug ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  if ((values.name ?? "").length < 2) return { error: "Please add your name.", values };
  if (!EMAIL_RE.test(values.email ?? "")) return { error: "Please enter a valid work email.", values };
  if ((values.company ?? "").length < 2) return { error: "Please add your company name.", values };
  if (fd.get("agree") !== "on") return { error: "Please agree to the Terms and Privacy notice.", values };
  let token: string | undefined;
  let companyId = "";
  await db();
  const spam = await spamProblem(fd, "signup");
  if (spam) return { error: spam, values };
  try {
    const res = await createCompanyWithOwner({ companyName: values.company!, name: values.name!, email: values.email!, phone: values.phone, size: values.size, slug: values.slug || undefined });
    token = res.inviteToken;
    companyId = String(res.company._id);
    // The confirmation link works for 24 hours (they can ask for a new one from the next page).
    await User.updateOne({ _id: res.user._id }, { $set: { inviteExpires: new Date(Date.now() + 864e5) } });
  } catch (e) {
    return { error: e instanceof Error && /already exists/.test(e.message) ? e.message : "We couldn’t create your workspace just now. Please try again in a minute.", values };
  }
  const link = confirmLink(token!);
  // W8: the confirmation email
  await queueEmail({ to: values.email!, kind: "signup", platform: true, brand: PLATFORM_BRAND, companyId, data: { first: first(values.name!), company: values.company!, link } }, { now: true });
  const q = new URLSearchParams({ email: values.email! });
  if (showLink()) q.set("link", link);
  redirect(`/sign-up/done?${q}`);
}

/**
 * W8 "Resend email". At most 3 an hour, one a minute. The answer is the same whether or not the email
 * has a workspace waiting, so nobody can use it to check which emails have signed up.
 */
export async function resendSignup(fd: FormData) {
  const email = str(fd, "email", 120).toLowerCase();
  const back = (key: "ok" | "err", msg: string, link?: string) => {
    const q = new URLSearchParams({ email, [key]: msg });
    if (link && showLink()) q.set("link", link);
    redirect(`/sign-up/done?${q}`);
  };
  if (!EMAIL_RE.test(email)) back("err", "Enter a valid email.");
  await db();
  const recent = await EmailJob.find({ to: email, kind: "signup", createdAt: { $gt: new Date(Date.now() - 3600e3) } }).select("createdAt").sort({ createdAt: -1 }).lean();
  if (recent[0] && Date.now() - new Date(recent[0].createdAt as unknown as Date).getTime() < 60e3) back("err", "We’ve just sent it. Please wait a minute before asking again.");
  if (recent.length >= 3) back("err", "We’ve sent it 3 times in the last hour. Check your spam folder, or try again later.");
  const user = await User.findOne({ email, role: "owner", status: "invited", inviteToken: { $exists: true, $ne: "" } });
  let link: string | undefined;
  if (user?.inviteToken && user.companyId) {
    user.inviteExpires = new Date(Date.now() + 864e5);
    await user.save();
    const company = await Company.findById(user.companyId).select("name").lean();
    link = confirmLink(user.inviteToken);
    await queueEmail({ to: email, kind: "signup", platform: true, brand: PLATFORM_BRAND, companyId: user.companyId, data: { first: first(user.name), company: company?.name ?? "your company", link } }, { now: true });
  }
  back("ok", "If this email has a workspace waiting to be confirmed, we’ve sent the link again.", link);
}
