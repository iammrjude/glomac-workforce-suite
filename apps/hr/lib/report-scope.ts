import "server-only";
import type { Types } from "mongoose";
import { Employee } from "@workforce/db";

export const MANAGER_SETS = ["employees", "leave", "attendance", "training", "programmes"];

/** For managers: the names of the people they manage or mentor (and themselves). Null means everyone. */
export async function teamNames(cid: Types.ObjectId | string, role: string, eid?: Types.ObjectId | string | null): Promise<Set<string> | null> {
  if (role !== "manager") return null;
  if (!eid) return new Set();
  const team = await Employee.find({ companyId: cid, $or: [{ managerId: eid }, { mentorId: eid }, { _id: eid }] }).select("name").lean();
  return new Set(team.map((t) => t.name));
}
