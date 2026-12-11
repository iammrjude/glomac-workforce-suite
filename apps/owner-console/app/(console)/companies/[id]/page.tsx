import type { Metadata } from "next";
import { requireArea } from "@/lib/session";
import { CompanyDetail } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Client company" };

export default async function CompanyPage({ params }: PageProps<"/companies/[id]">) {
  return <CompanyDetail ctx={await requireArea("companies")} id={(await params).id} />;
}
