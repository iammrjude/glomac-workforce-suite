import type { Metadata } from "next";
import { getCtx } from "@/lib/session";
import { CertificateList } from "./list";

export const instant = false;
export const metadata: Metadata = { title: "Certificates" };

export default async function CertificatesPage() {
  return <CertificateList ctx={await getCtx()} />;
}
