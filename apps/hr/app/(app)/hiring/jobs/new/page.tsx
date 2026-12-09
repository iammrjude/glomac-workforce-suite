import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { JobEditor } from "../editor";

export const instant = false;
export const metadata: Metadata = { title: "New job" };

export default async function NewJobPage() {
  const ctx = await requireRole(["owner", "hr"]);
  return <JobEditor company={ctx.company} />;
}
