import Link from "next/link";
import { StatePanel } from "@/components/state";

export default function NotFound() {
  return (
    <StatePanel big="404" title="We can’t find that" text="It may have been removed, or the link was typed wrong.">
      <Link href="/" className="btn bp">Back to the console</Link>
    </StatePanel>
  );
}
