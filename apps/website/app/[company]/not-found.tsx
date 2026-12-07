import Link from "next/link";
import { Wrap, buttonClass } from "@/components/ui";

/** Shown inside a company's careers pages, e.g. for a role that has closed. */
export default function CompanyNotFound() {
  return (
    <section className="py-16 sm:py-24">
      <Wrap className="flex flex-col items-center gap-4 text-center">
        <span className="font-display text-[56px] font-extrabold leading-none text-gold">404</span>
        <h1 className="font-display text-[28px] font-extrabold sm:text-[36px]">We can&apos;t find that page</h1>
        <p className="max-w-120 text-muted">The role may have closed, or the link may be wrong.</p>
        <Link href="../careers" className={buttonClass("secondary")}>See open roles</Link>
      </Wrap>
    </section>
  );
}
