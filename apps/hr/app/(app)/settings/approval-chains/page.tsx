import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { Chains } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Approval chains" };

export default async function ChainsPage() {
  return <Chains ctx={await requireRole(["owner", "hr"])} />;
}
