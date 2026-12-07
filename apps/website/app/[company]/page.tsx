import { redirect } from "next/navigation";
import { getCompany } from "@/lib/company";

// Every page here reads live company data from MongoDB, so it is allowed to wait for it.
export const instant = false;

/** /acme → /acme/careers. Unknown addresses show the 404 page from the layout instead. */
export default async function CompanyHome({ params }: PageProps<"/[company]">) {
  const { company } = await params;
  if (await getCompany(company)) redirect(`/${company}/careers`);
  return null;
}
