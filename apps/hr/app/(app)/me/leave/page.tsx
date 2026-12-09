import type { Metadata } from "next";
import { requireEmployee } from "@/lib/session";
import { MyLeave } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "My leave" };

export default async function MyLeavePage() {
  const ctx = await requireEmployee();
  return <MyLeave ctx={ctx} e={ctx.employee} />;
}
