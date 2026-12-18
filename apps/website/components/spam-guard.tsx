// apps/website/components/spam-guard.tsx
"use client";

import { useEffect, useRef } from "react";

/**
 * Two hidden fields for spam protection (see lib/spam.ts): a trap field people never see, and the time the form opened.
 * Put it inside every public form. The time is set in the browser when the form appears, not when the page is built.
 */
export function SpamGuard() {
  const opened = useRef<HTMLInputElement>(null);
  useEffect(() => { if (opened.current) opened.current.value = String(Date.now()); }, []);
  return (
    <>
      <div aria-hidden className="absolute left-[-9999px] h-px w-px overflow-hidden">
        <label>Leave this empty<input type="text" name="website_url" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
      </div>
      {/* No value prop: React would reset a hidden field's value on every re-render. The effect above fills it. */}
      <input ref={opened} type="hidden" name="opened_at" />
    </>
  );
}
