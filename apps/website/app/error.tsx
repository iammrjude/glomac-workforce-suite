"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui";

/** Shown when a page fails on the server, e.g. the database can't be reached. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="flex flex-1 items-center justify-center bg-surface px-5 py-20">
      <div className="flex max-w-130 flex-col items-center gap-4 text-center">
        <span className="font-display text-[56px] font-extrabold leading-none text-coral">Oops</span>
        <h1 className="font-display text-[28px] font-extrabold sm:text-[36px]">Something went wrong on our side</h1>
        <p className="text-muted">Please try again in a minute. If it keeps happening, email sales@glomac.example.</p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={reset} className={buttonClass("primary")}>Try again</button>
          <Link href="/" className={buttonClass("secondary")}>Go to home</Link>
        </div>
      </div>
    </main>
  );
}
