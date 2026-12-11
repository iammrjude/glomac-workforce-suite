import type { Metadata } from "next";
import { requireArea } from "@/lib/session";
import { Licences } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Licence keys" };

export default async function LicencesPage() {
  return <Licences ctx={await requireArea("licences")} />;
}
