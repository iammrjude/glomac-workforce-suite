import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { ProjectForm } from "../form";

export const instant = false;
export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  const ctx = await requireRole(["owner", "hr", "manager"]);
  return <div className="mx-auto flex w-full max-w-3xl flex-col gap-5"><PageHead title="New project" crumbs={[{ label: "Projects", href: "/projects" }]} /><ProjectForm ctx={ctx} /></div>;
}
