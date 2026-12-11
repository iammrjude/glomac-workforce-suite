import type { Metadata } from "next";
import { requireArea } from "@/lib/session";
import { Plans } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Plans and pricing" };

export default async function PlansPage() {
  return <Plans ctx={await requireArea("plans")} />;
}
