import type { Metadata } from "next";
import { requireArea } from "@/lib/session";
import { InvoiceView } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: PageProps<"/invoices/[number]">) {
  return <InvoiceView ctx={await requireArea("invoices")} number={(await params).number} />;
}
