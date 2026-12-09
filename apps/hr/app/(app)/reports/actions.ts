"use server";

import { Company } from "@workforce/db";
import { done, fail, mutCtx, str } from "@/lib/actions";

/** Save the current report settings under a name. */
export async function saveReport(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const name = str(fd, "name").slice(0, 60), query = str(fd, "query").slice(0, 600);
  if (!name) fail(`/reports?${query}`, "Give the report a name.");
  if (!/^[\w%=&.+-]*$/.test(query)) fail("/reports", "That report can’t be saved.");
  const list = (ctx.company.savedReports ?? []).filter((r) => r.name !== name).map((r) => ({ name: r.name, query: r.query, by: r.by, at: r.at }));
  await Company.updateOne({ _id: ctx.company._id }, { $set: { savedReports: [{ name, query, by: ctx.user.name, at: new Date() }, ...list].slice(0, 30) } });
  done(`/reports?${query}`, `Saved “${name}”.`);
}

export async function deleteReport(fd: FormData) {
  const ctx = await mutCtx(["owner", "hr", "manager"]);
  const name = str(fd, "name");
  await Company.updateOne({ _id: ctx.company._id }, { $pull: { savedReports: { name } } });
  done("/reports", "Report removed.");
}
