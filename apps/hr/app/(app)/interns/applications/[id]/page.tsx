import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { ApplicantView } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Internship applicant" };

export default async function ApplicantPage({ params }: PageProps<"/interns/applications/[id]">) {
  const ctx = await requireRole(["owner", "hr", "auditor"]);
  return <ApplicantView ctx={ctx} id={(await params).id} />;
}
