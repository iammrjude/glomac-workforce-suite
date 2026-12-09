import { AuthFrame } from "@/components/auth-frame";

export default function Loading() {
  return (
    <AuthFrame>
      <div className="flex animate-pulse flex-col gap-4" aria-busy="true" aria-label="Loading">
        <div className="h-7 w-40 rounded-lg bg-line" />
        <div className="h-4 w-64 rounded bg-surface" />
        <div className="h-11 rounded-xl bg-surface" />
        <div className="h-11 rounded-xl bg-surface" />
        <div className="h-11 rounded-xl bg-line" />
      </div>
    </AuthFrame>
  );
}
