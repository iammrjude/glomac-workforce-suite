// apps/website/lib/spam.ts
import "server-only";
import { headers } from "next/headers";
import { allow, HOUR, ipFrom } from "@workforce/db";

/**
 * Spam protection for the public forms (book a demo, sign up, job and internship applications), with no CAPTCHA:
 *  1. a hidden field that people never see but bots fill in,
 *  2. a minimum time: a form sent less than 3 seconds after it opened is treated as a bot,
 *  3. at most 5 sends an hour from one network for each kind of form.
 * Returns a message to show, or null when the form may be saved. Call it after the database is connected.
 */
export async function spamProblem(fd: FormData, kind: "demo" | "signup" | "apply"): Promise<string | null> {
  if (String(fd.get("website_url") ?? "").trim()) return "We couldn’t send this. Please try again.";
  const opened = Number(fd.get("opened_at") ?? 0);
  if (!opened || Date.now() - opened < 3000) return "Please take a moment to check your details, then send again.";
  const ip = ipFrom(await headers());
  if (!(await allow(`form:${kind}:${ip}`, 5, HOUR))) return "Too many forms sent from your network. Please try again in an hour.";
  return null;
}
