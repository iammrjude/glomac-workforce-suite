import type { Metadata } from "next";
import { requireArea } from "@/lib/session";
import { Companies } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Client companies" };

export default async function CompaniesPage({ searchParams }: PageProps<"/companies">) {
  return <Companies ctx={await requireArea("companies")} q={await searchParams} />;
}
