"use client";

import { useEffect } from "react";
import { StatePanel } from "@/components/state";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <StatePanel big="Oops" title="Something went wrong" text="Nothing was changed. Try again; if it keeps happening, check the server log for this code." code={error.digest ?? "unknown"}>
      <button type="button" className="btn bp" onClick={() => reset()}>Try again</button>
    </StatePanel>
  );
}
