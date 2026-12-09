import type { Metadata } from "next";
import { getCtx } from "@/lib/session";
import { Rooms } from "./view";

export const instant = false;
export const metadata: Metadata = { title: "Meeting rooms" };

export default async function RoomsPage() {
  return <Rooms ctx={await getCtx()} />;
}
