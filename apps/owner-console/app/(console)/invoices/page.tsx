import type { Metadata } from "next";
import { requireArea } from "@/lib/session";
import { Invoices } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Invoices and payments" };

export default async function InvoicesPage({ searchParams }: PageProps<"/invoices">) {
  return <Invoices ctx={await requireArea("invoices")} q={await searchParams} />;
}
