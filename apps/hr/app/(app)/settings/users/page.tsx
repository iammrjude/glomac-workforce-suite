import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { Users } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Users and roles" };

export default async function UsersPage() {
  return <Users ctx={await requireRole(["owner", "hr"])} />;
}
