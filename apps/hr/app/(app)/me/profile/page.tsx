import type { Metadata } from "next";
import { getCtx } from "@/lib/session";
import { MyProfile } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "My profile" };

export default async function MyProfilePage() {
  const ctx = await getCtx();
  return <MyProfile ctx={ctx} e={ctx.employee} />;
}
