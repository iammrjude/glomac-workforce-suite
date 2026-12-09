import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { sp } from "@/lib/data";
import { Profile } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Employee profile" };

export default async function EmployeePage({ params, searchParams }: PageProps<"/people/[id]">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const [{ id }, q] = await Promise.all([params, searchParams]);
  return <Profile ctx={ctx} id={id} tab={sp(q.tab)} />;
}
