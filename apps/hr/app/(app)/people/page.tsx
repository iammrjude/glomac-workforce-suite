import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { sp } from "@/lib/data";
import { PeopleList } from "./list";

export const instant = false;
export const metadata: Metadata = { title: "Employees" };

export default async function PeoplePage({ searchParams }: PageProps<"/people">) {
  const ctx = await requireRole(["owner", "hr", "manager", "auditor"]);
  const q = await searchParams;
  return <PeopleList ctx={ctx} query={{ q: sp(q.q).slice(0, 80), type: sp(q.type), dept: sp(q.dept), loc: sp(q.loc), status: sp(q.status), page: Math.max(1, Number(sp(q.page)) || 1) }} />;
}
