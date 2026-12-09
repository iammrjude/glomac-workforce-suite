import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Project } from "@workforce/db";
import { ConfirmSubmit } from "@/components/client";
import { PageHead } from "@/components/ui";
import { idOrNull } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { deleteProject } from "../../actions";
import { ProjectForm } from "../../form";

export const instant = false;
export const metadata: Metadata = { title: "Edit project" };

export default async function EditProjectPage({ params }: PageProps<"/projects/[id]/edit">) {
  const ctx = await requireRole(["owner", "hr", "manager"]);
  const p = await Project.findOne({ _id: idOrNull((await params).id), companyId: ctx.company._id }).lean();
  if (!p) notFound();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <PageHead title={`Edit ${p.name}`} crumbs={[{ label: "Projects", href: "/projects" }, { label: p.name, href: `/projects/${p._id}` }]} />
      <ProjectForm ctx={ctx} p={p} />
      {ctx.role !== "manager" ? <form action={deleteProject}><input type="hidden" name="id" value={String(p._id)} /><ConfirmSubmit message={`Delete ${p.name}? Its assignments are removed too. This can’t be undone.`}>Delete project</ConfirmSubmit></form> : null}
    </div>
  );
}
