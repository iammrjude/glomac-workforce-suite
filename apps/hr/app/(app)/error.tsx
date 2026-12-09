"use client";

import { useEffect } from "react";
import { StatePanel } from "@/components/state";

/** Design O4: something went wrong. Shows a short code people can quote to support. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const code = `WS-${(error.digest ?? "0000").slice(0, 4).toUpperCase()}-${new Date().toISOString().slice(5, 10).replace("-", "")}`;
  const website = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3002";
  return (
    <StatePanel big="Oops" title="Something went wrong on our side" text="Nothing you entered was lost. Try again in a moment. If it keeps happening, tell us the code below and we’ll fix it." code={code}>
      <a href={`${website}/contact`} className="btn bs">Contact support</a>
      <button type="button" className="btn bp" onClick={() => reset()}>Try again</button>
    </StatePanel>
  );
}
