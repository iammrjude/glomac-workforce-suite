import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { CandidateView } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Candidate" };

export default async function CandidatePage({ params }: PageProps<"/hiring/candidates/[id]">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  return <CandidateView ctx={ctx} id={(await params).id} />;
}
