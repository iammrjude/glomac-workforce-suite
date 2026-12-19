// apps/owner-console/app/(auth)/forms.tsx
"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle } from "lucide-react";
import { acceptInvite, signIn, type AuthState } from "./actions";
import { PasswordInput } from "@workforce/ui/client";

function Go({ children, pending }: { children: React.ReactNode; pending: string }) {
  const s = useFormStatus();
  return <button type="submit" disabled={s.pending} className="btn bp h-11 w-full">{s.pending ? pending : children}</button>;
}
function ErrorLine({ text }: { text?: string }) {
  if (!text) return null;
  return <p role="alert" className="flex items-start gap-2 rounded-[10px] bg-coral-50 px-3 py-2.5 text-[13px] text-[#a23f22]"><AlertTriangle size={15} className="mt-px shrink-0" aria-hidden />{text}</p>;
}

export function SignInForm() {
  const [state, action] = useActionState<AuthState, FormData>(signIn, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <ErrorLine text={state.error} />
      <div className="field">
        <label htmlFor="email">Glomac email</label>
        <input id="email" name="email" type="email" autoComplete="username" placeholder="you@theglomacgroup.com" defaultValue={state.email} className="inp" required />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <PasswordInput id="password" name="password" autoComplete="current-password" className="inp" required />
      </div>
      <Go pending="Signing in…">Sign in</Go>
    </form>
  );
}

export function InviteForm({ token }: { token: string }) {
  const [state, action] = useActionState<AuthState, FormData>(acceptInvite, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <ErrorLine text={state.error} />
      <div className="field">
        <label htmlFor="password">New password</label>
        <PasswordInput id="password" name="password" autoComplete="new-password" className="inp" required aria-describedby="pw-hint" />
        <span id="pw-hint" className="hint">At least 12 characters, with letters, numbers and a symbol.</span>
      </div>
      <div className="field">
        <label htmlFor="confirm">Type it again</label>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" className="inp" required />
      </div>
      <Go pending="Saving…">Set password and sign in</Go>
    </form>
  );
}
