import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { sp } from "@/lib/data";
import { LeaveRequests } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Leave requests" };

export default async function LeavePage({ searchParams }: PageProps<"/leave">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  return <LeaveRequests ctx={ctx} show={sp((await searchParams).show)} />;
}
