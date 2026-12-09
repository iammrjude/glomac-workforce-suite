import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Company, connect } from "@workforce/db";

export const KIOSK_COOKIE = "wfs_kiosk";
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** The company and location this tablet was set up for, or null. */
export async function getKiosk() {
  await connection();
  const token = (await cookies()).get(KIOSK_COOKIE)?.value;
  if (!token || token.length < 20) return null;
  await connect();
  const hash = sha(token);
  const company = await Company.findOne({ "kiosks.tokenHash": hash }).lean();
  if (!company || company.status === "suspended") return null;
  const k = company.kiosks.find((x) => x.tokenHash === hash)!;
  return { company, location: k.location ?? "", hash };
}
