import type { Metadata } from "next";
import { Card, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { requireRole } from "@/lib/session";
import { saveCriteria } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Review templates" };

/** L5: what people are rated on in reviews and intern evaluations. */
export default async function ReviewTemplatesPage() {
  const ctx = await requireRole(["owner", "hr"]);
  return (
    <>
      <PageHead title="Review templates" sub="Criteria and the rating scale for reviews" crumbs={[{ label: "Settings" }]} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card title="Behaviours everyone is rated on" sub="Used in annual and mid-year reviews, and in intern final evaluations. Goals are added for each person.">
          <form action={saveCriteria} className="flex flex-col gap-3">
            <div className="field"><label htmlFor="criteria">One per line</label><textarea id="criteria" name="criteria" rows={8} className="inp" defaultValue={(ctx.company.reviewCriteria ?? []).join("\n")} /></div>
            <Submit className="self-start">Save template</Submit>
          </form>
        </Card>
        <Card title="Rating scale">
          <ol className="list text-[14px]">{["Below expectations", "Developing", "Meets expectations", "Exceeds expectations", "Outstanding"].map((s, i) => <li key={s}><b className="w-6">{i + 1}</b>{s}</li>)}</ol>
        </Card>
      </div>
    </>
  );
}
