import type { Metadata } from "next";
import { requireArea } from "@/lib/session";
import { Settings } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Owner settings" };

export default async function SettingsPage() {
  return <Settings ctx={await requireArea("settings")} />;
}
