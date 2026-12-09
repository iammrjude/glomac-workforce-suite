import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { Toast } from "@/components/client";
import { getCtx } from "@/lib/session";

async function Shell({ children }: { children: React.ReactNode }) {
  const ctx = await getCtx();
  return <AppShell ctx={ctx}>{children}</AppShell>;
}

/** Shown for a moment while the signed-in frame loads. */
function ShellSkeleton() {
  return (
    <div className="min-h-screen bg-surface md:flex" aria-busy="true" aria-label="Loading">
      <div className="hidden h-screen w-19 bg-navy md:block xl:w-64" />
      <div className="flex-1">
        <div className="h-16 border-b border-line bg-white" />
        <div className="flex animate-pulse flex-col gap-4 p-6 xl:p-8">
          <div className="h-8 w-64 rounded-lg bg-line" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-32 rounded-[14px] bg-white" />)}</div>
          <div className="h-72 rounded-[14px] bg-white" />
        </div>
      </div>
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Suspense fallback={<ShellSkeleton />}>
        <Shell>{children}</Shell>
      </Suspense>
      <Suspense fallback={null}><Toast /></Suspense>
    </>
  );
}
