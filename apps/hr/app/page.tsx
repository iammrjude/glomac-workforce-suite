import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, homeFor } from "@/lib/session";

async function Go(): Promise<never> {
  const s = await getSession();
  redirect(s?.cid ? homeFor(s.role) : "/sign-in");
}

/** The bare address sends people to their home screen, or to sign in. */
export const instant = false;

export default function Home() {
  return <Suspense fallback={null}><Go /></Suspense>;
}
