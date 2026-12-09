import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Clock in", robots: { index: false } };

/** The shared tablet has its own full-screen frame. */
export default function KioskLayout({ children }: LayoutProps<"/kiosk">) {
  return <Suspense fallback={<div className="min-h-dvh bg-surface" />}>{children}</Suspense>;
}
