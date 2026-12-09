import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { StaffTypes } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Staff types" };

export default async function StaffTypesPage() {
  return <StaffTypes ctx={await requireRole(["owner", "hr"])} />;
}
