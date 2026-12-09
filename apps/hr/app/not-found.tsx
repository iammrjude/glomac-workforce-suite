import Link from "next/link";
import { StatePanel } from "@/components/state";

/** Design O5 for addresses outside the app frame. */
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-5">
      <StatePanel big="404" title="We can’t find that page" text="It may have been moved, or the link was typed wrong.">
        <Link href="/" className="btn bp">Go to my home page</Link>
      </StatePanel>
    </main>
  );
}
