import { Note, PageHero, Wrap } from "./ui";

export type LegalSection = { title: string; body: string };

/** Shared layout for Terms, Privacy and the DPA: contents on the left, sections on the right. */
export function LegalPage({ title, sections }: { title: string; sections: LegalSection[] }) {
  return (
    <>
      <PageHero eyebrow="Legal" title={title} lead="Version 2026-11 · Glomac" />
      <section className="py-12 sm:py-16 lg:pb-[88px]">
        <Wrap className="grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-14">
          <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
            <p className="mb-3 text-xs font-bold uppercase tracking-[.08em] text-muted">On this page</p>
            <ol className="flex flex-col gap-1">
              {sections.map((s, i) => (
                <li key={s.title}><a href={`#s${i}`} className="block rounded-lg px-3 py-2 text-sm text-[#3a4456] hover:bg-surface hover:text-navy">{i + 1}. {s.title}</a></li>
              ))}
            </ol>
          </nav>
          <div className="flex max-w-[720px] flex-col gap-8">
            <Note>Template for discussion. Have a Nigerian lawyer review it, and fill in the details, before relying on it with customers.</Note>
            {sections.map((s, i) => (
              <section key={s.title} id={`s${i}`} aria-labelledby={`s${i}-h`}>
                <h2 id={`s${i}-h`} className="font-display text-[22px] font-extrabold">{i + 1}. {s.title}</h2>
                <p className="mt-3 text-[16px] leading-[1.7] text-[#3a4456]">{s.body}</p>
              </section>
            ))}
          </div>
        </Wrap>
      </section>
    </>
  );
}
