import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Job } from "@workforce/db";
import { Card } from "@/components/ui";
import { Submit } from "@/components/client";
import { idOrNull } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { JobEditor } from "../../editor";
import { setJobStatus } from "../../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Edit job" };

export default async function EditJobPage({ params }: PageProps<"/hiring/jobs/[id]/edit">) {
  const ctx = await requireRole(["owner", "hr"]);
  const id = idOrNull((await params).id);
  const job = id ? await Job.findOne({ _id: id, companyId: ctx.company._id }).lean() : null;
  if (!job) notFound();
  return (
    <>
      <JobEditor company={ctx.company} job={job} />
      <Card title="Status" sub={job.status === "open" ? "Open on your careers page" : job.status === "closed" ? "Closed — no new applications" : "Not published yet"}>
        <form action={setJobStatus} className="flex flex-wrap gap-2.5">
          <input type="hidden" name="id" value={String(job._id)} /><input type="hidden" name="back" value={`/hiring/jobs/${job._id}/edit`} />
          {job.status !== "draft" ? <Submit variant="s" name="status" value="draft">Pause (hide from careers page)</Submit> : null}
          {job.status !== "closed" ? <Submit variant="d" name="status" value="closed">Close job</Submit> : <Submit name="status" value="open">Reopen</Submit>}
        </form>
      </Card>
    </>
  );
}
