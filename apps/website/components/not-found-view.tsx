import Link from "next/link";

/*
 * The body of the website's 404 page, shared by every place that can show it.
 * Built from the website canvas designs:
 *   desktop W12 (NotFound), tablet (TNotFound) and phone (MNotFound).
 *
 * Colours used, all taken from those designs:
 *   #FFFFFF  page background            -> bg-white
 *   #E4E7EC  big "404"                   -> text-line
 *   #14213D  heading                     -> text-navy
 *   #3A4456  "It may have moved…" text   -> text-[#3a4456]
 *   #1B2333  outline button text         -> text-ink
 *   #D5DAE1  outline button border       -> border-[#d5dae1]
 *   #1F7A70  "Home" button               -> bg-teal
 *   #F4F6F8  outline button hover        -> bg-surface
 *   #17635B  "Home" button hover         -> bg-teal-600
 *
 * Sizes from the designs:
 *   side padding  16px phone · 28px tablet · 32px desktop
 *   top/bottom    96px on every screen
 *   "404"         96px Manrope 800 on every screen
 *   heading       28px phone · 34px tablet and desktop
 *   text          18px, line height 1.6
 *   buttons       9px × 16px padding, 9px corners, 14px semibold, 10px apart
 */

const button =
  "inline-flex items-center justify-center whitespace-nowrap rounded-[9px] border px-4 py-[9px] font-sans text-sm font-semibold leading-[1.45] transition-colors";
const outline = `${button} border-[#d5dae1] bg-white text-ink hover:bg-surface`;
const primary = `${button} border-transparent bg-teal text-white hover:bg-teal-600`;

export function NotFoundView() {
  return (
    <section className="flex flex-1 flex-col bg-white py-24">
      <div className="mx-auto flex w-full max-w-160 flex-col items-center gap-4 px-4 text-center sm:px-7 lg:px-8">
        <p aria-hidden className="font-display text-[96px] font-extrabold leading-normal tracking-[-.03em] text-line">
          404
        </p>
        <h1 className="font-display text-[28px] font-extrabold leading-[1.45] tracking-[-.01em] text-navy sm:text-[34px]">
          We can&apos;t find that page
        </h1>
        <p className="text-lg leading-[1.6] text-[#3a4456]">It may have moved. Try one of these instead.</p>
        <nav aria-label="Suggested pages" className="flex flex-wrap justify-center gap-2.5">
          <Link href="/features" className={outline}>Features</Link>
          <Link href="/pricing" className={outline}>Pricing</Link>
          <Link href="/help" className={outline}>Help centre</Link>
          <Link href="/" className={primary}>Home</Link>
        </nav>
      </div>
    </section>
  );
}
