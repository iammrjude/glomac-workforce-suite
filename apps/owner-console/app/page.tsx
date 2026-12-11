import { redirect } from "next/navigation";
import { getCtx, homeFor } from "@/lib/session";

export const instant = false;

export default async function Home() {
  redirect(homeFor((await getCtx()).role));
}
