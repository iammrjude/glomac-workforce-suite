import Link from "next/link";
import { StatePanel } from "@/components/state";

/** Design O5, inside the app frame. */
export default function NotFound() {
  return (
    <StatePanel big="404" title="We can’t find that page" text="It may have been moved, or the link was typed wrong.">
      <Link href="/dashboard" className="btn bp">Go to dashboard</Link>
    </StatePanel>
  );
}
