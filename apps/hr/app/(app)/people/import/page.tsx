import type { Metadata } from "next";
import { Download } from "lucide-react";
import { Employee } from "@workforce/db";
import { PageHead } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { ImportWizard } from "./wizard";
import { importEmployees } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Bulk import" };

/** E3: bring in staff from a spreadsheet. The file is read in the browser; only the checked rows are sent. */
export default async function ImportPage() {
  const ctx = await requireRole(["owner", "hr"]);
  const emails = (await Employee.find({ companyId: ctx.company._id, email: { $ne: "" } }).select("email").lean()).map((e) => e.email ?? "");
  return (
    <>
      <PageHead title="Bulk import" sub="Bring in staff from a spreadsheet" crumbs={[{ label: "Employees", href: "/people" }, { label: "Import" }]} actions={<a className="btn bs" href="/api/import-template" download><Download size={16} aria-hidden />Download template</a>} />
      <ImportWizard existing={emails} action={importEmployees} />
    </>
  );
}
