// apps/owner-console/app/(console)/emails/actions.ts
"use server";

import { EmailJob } from "@workforce/db";
import { processQueue, retryEmail } from "@workforce/email";
import { done, fail, log, mutCtx, str } from "@/lib/actions";
import { idOrNull } from "@/lib/data";

/** Try a failed email again. */
export async function retry(fd: FormData) {
  const ctx = await mutCtx("settings");
  const id = idOrNull(str(fd, "id"));
  const job = id ? await EmailJob.findById(id).select("to kind status").lean() : null;
  if (!job || job.status !== "failed") fail("/emails", "That email wasn’t found, or it isn’t a failed one.");
  await retryEmail(job._id);
  await processQueue({ max: 1, budgetMs: 15_000 });
  await log(ctx, "Retried email", `${job.kind} to ${job.to}`);
  done("/emails?s=failed", `Tried again. Check its status below.`);
}

/** Send what is waiting now, instead of waiting for the next 15-minute run. */
export async function sendNow() {
  const ctx = await mutCtx("settings");
  const r = await processQueue({ max: 100, budgetMs: 40_000 });
  await log(ctx, "Sent waiting emails", `${r.sent} sent`);
  done("/emails", `${r.sent + r.logged} sent${r.retry ? `, ${r.retry} will be tried again` : ""}${r.failed ? `, ${r.failed} failed` : ""}${r.limitReached ? ". The daily limit has been reached; the rest go tomorrow" : ""}.`);
}
