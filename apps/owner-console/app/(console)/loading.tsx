/** Loading skeleton while a page's data arrives (design M12, "Loading"). */
export default function Loading() {
  return (
    <div className="flex animate-pulse flex-col gap-5" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-56 rounded-lg bg-line" />
      <div className="h-4 w-80 max-w-full rounded bg-line/70" />
      <div className="card flex flex-col gap-3">
        <div className="h-4 w-1/3 rounded bg-surface" />
        <div className="h-3 w-2/3 rounded bg-surface" />
        <div className="h-3 w-1/2 rounded bg-surface" />
        <div className="h-3 w-3/5 rounded bg-surface" />
        <div className="mt-2 h-9 w-36 rounded-lg bg-surface" />
      </div>
    </div>
  );
}
