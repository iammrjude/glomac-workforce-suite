// apps/hr/app/(app)/settings/approval-chains/page.tsx
import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { Chains } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Approval steps" };

/** L3: approval steps and payroll deputies. */
export default async function ChainsPage() {
  return <Chains ctx={await requireRole(["owner", "hr"])} />;
}
