import { ButtonLink, Wrap } from "./ui";

/** The body of the website's 404 page, shared by every place that can show it. */
export function NotFoundView() {
  return (
    <div className="bg-surface py-16 sm:py-24">
      <Wrap className="flex flex-col items-center gap-5 text-center">
        <span className="font-display text-[64px] font-extrabold leading-none text-gold sm:text-[96px]">404</span>
        <h1 className="font-display text-[30px] font-extrabold sm:text-[40px]">We can&apos;t find that page</h1>
        <p className="text-lg text-muted">It may have moved. Try one of these instead.</p>
        <div className="mt-2 grid w-full max-w-130 gap-3 sm:grid-cols-2">
          <ButtonLink href="/features" variant="secondary">Features</ButtonLink>
          <ButtonLink href="/pricing" variant="secondary">Pricing</ButtonLink>
          <ButtonLink href="/help" variant="secondary">Help centre</ButtonLink>
          <ButtonLink href="/">Home</ButtonLink>
        </div>
      </Wrap>
    </div>
  );
}
