import { Suspense } from "react";
import { Toast } from "@/components/client";

/** The setup wizard has its own frame, without the app menu. */
export default function SetupLayout({ children }: LayoutProps<"/setup">) {
  return (
    <div className="min-h-dvh bg-surface">
      <Suspense fallback={<div className="min-h-dvh" />}>{children}</Suspense>
      <Suspense><Toast /></Suspense>
    </div>
  );
}
