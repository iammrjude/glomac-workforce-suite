import "server-only";
import { cache } from "react";
import { Company, Job, isValidId } from "@workforce/db";
import { pageDb } from "./db";

/** A client company's public details, looked up by the slug in the address (e.g. /acme/careers). */
export const getCompany = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  await pageDb();
  return Company.findOne({ slug, status: { $ne: "suspended" } }).select("name slug initials colors email phone address careersHeadline careersIntro about").lean();
});

export const getOpenJob = cache(async (companyId: string, jobId: string) => {
  if (!isValidId(jobId)) return null;
  await pageDb();
  return Job.findOne({ _id: jobId, companyId, status: "open" }).lean();
});

export const shortName = (name: string) => name.replace(/\s+(Nigeria\s+)?(Ltd|Limited|PLC|Plc|Inc)\.?$/i, "").replace(/\s+Nigeria$/i, "").trim() || name;

export function dateLong(d?: Date | null) {
  return d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" }) : "";
}
export function dateShort(d?: Date | null) {
  return d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }) : "";
}

export const STAFF_TYPE: Record<string, [string, "navy" | "plum" | "teal" | "gold" | "gray"]> = {
  full_time: ["Full-time", "navy"], contract: ["Contract", "plum"], part_time: ["Part-time", "teal"], intern: ["Intern", "gold"],
  nysc: ["NYSC", "gold"], apprentice: ["Apprentice", "gold"], casual: ["Casual", "gray"], consultant: ["Consultant", "gray"],
};
