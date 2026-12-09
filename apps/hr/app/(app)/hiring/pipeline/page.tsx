import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { sp } from "@/lib/data";
import { Pipeline } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Hiring pipeline" };

export default async function PipelinePage({ searchParams }: PageProps<"/hiring/pipeline">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const q = await searchParams;
  return <Pipeline ctx={ctx} jobId={sp(q.job)} more={sp(q.more)} />;
}
