import { Suspense } from "react";
import { getCtx } from "@/lib/session";
import { SettingsNav } from "./nav";

async function Nav() {
  const ctx = await getCtx();
  return <SettingsNav only={ctx.role === "auditor" ? ["audit"] : ctx.role === "owner" || ctx.role === "hr" ? undefined : []} />;
}

/** Settings pages share a menu (L1–L14). */
export default function SettingsLayout({ children }: LayoutProps<"/settings">) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[210px_minmax(0,1fr)]">
      <Suspense fallback={<div className="h-10 lg:h-96" />}><Nav /></Suspense>
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
    </div>
  );
}
