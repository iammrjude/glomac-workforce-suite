"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, KeyRound, Mail, Smartphone } from "lucide-react";
import { acceptInvite, forgotPassword, requestCode, resetPassword, signIn, verifyCode, type AuthState } from "./actions";

function Go({ children, pending = "Please wait…" }: { children: React.ReactNode; pending?: string }) {
  const s = useFormStatus();
  return <button type="submit" disabled={s.pending} className="btn bp h-11 w-full">{s.pending ? pending : children}</button>;
}

function ErrorLine({ text }: { text?: string }) {
  if (!text) return null;
  return <p role="alert" className="flex items-start gap-2 rounded-[10px] bg-coral-50 px-3 py-2.5 text-[13px] text-[#a23f22]"><AlertTriangle size={15} className="mt-px shrink-0" aria-hidden />{text}</p>;
}

export function SignInForm() {
  const [tab, setTab] = useState<"email" | "phone">("email");
  const [state, action] = useActionState<AuthState, FormData>(signIn, {});
  const [codeState, codeAction] = useActionState<AuthState, FormData>(requestCode, {});
  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Sign in with" className="grid grid-cols-2 gap-1 rounded-[11px] bg-surface p-1">
        {(["email", "phone"] as const).map((t) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={`flex h-9 items-center justify-center gap-2 rounded-[9px] text-sm font-semibold ${tab === t ? "bg-white text-navy shadow-[0_1px_2px_rgb(16_24_40/.08)]" : "text-muted"}`}>
            {t === "email" ? <Mail size={15} aria-hidden /> : <Smartphone size={15} aria-hidden />}{t === "email" ? "Email" : "Phone"}
          </button>
        ))}
      </div>

      {tab === "email" ? (
        <form action={action} className="flex flex-col gap-4" noValidate>
          <ErrorLine text={state.error} />
          <div className="field">
            <label htmlFor="email">Work email</label>
            <input id="email" name="email" type="email" autoComplete="username" placeholder="you@company.ng" defaultValue={state.values?.email} className="inp" required />
          </div>
          <div className="field">
            <div className="flex items-center justify-between"><label htmlFor="password">Password</label><Link href="/forgot-password" className="text-[12.5px] font-semibold no-underline">Forgot password?</Link></div>
            <input id="password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" className="inp" required />
          </div>
          <label className="flex items-center gap-2.5 text-[13px]"><input type="checkbox" name="remember" defaultChecked className="size-4 accent-teal" />Keep me signed in on this computer</label>
          <Go pending="Signing in…">Sign in</Go>
        </form>
      ) : (
        <form action={codeAction} className="flex flex-col gap-4" noValidate>
          <input type="hidden" name="mode" value="phone" />
          <ErrorLine text={codeState.error} />
          <div className="field">
            <label htmlFor="who">Phone number</label>
            <input id="who" name="who" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 000 0000" defaultValue={codeState.values?.who} className="inp" required />
            <span className="hint">We’ll text you a 6-digit code. No password needed.</span>
          </div>
          <Go pending="Sending code…">Send me a code</Go>
        </form>
      )}

      {tab === "email" ? (
        <>
          <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
          <form action={codeAction}>
            <input type="hidden" name="mode" value="email" />
            <input type="hidden" name="who" value={state.values?.email ?? ""} />
            <button type="button" className="btn bs h-11 w-full" onClick={(e) => {
              const email = (document.getElementById("email") as HTMLInputElement | null)?.value ?? "";
              const form = e.currentTarget.form!;
              (form.elements.namedItem("who") as HTMLInputElement).value = email;
              form.requestSubmit();
            }}><KeyRound size={16} aria-hidden />Sign in with a one-time code</button>
            {codeState.error && tab === "email" ? <div className="mt-3"><ErrorLine text={codeState.error} /></div> : null}
          </form>
        </>
      ) : null}
    </div>
  );
}

export function CodeForm({ dev }: { dev?: string }) {
  const [state, action] = useActionState<AuthState, FormData>(verifyCode, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <ErrorLine text={state.error} />
      {dev ? <p className="rounded-[10px] bg-gold-50 px-3 py-2.5 text-[13px] text-[#5e4508]">Developer preview: no text-message service is connected yet, so your code is <b>{dev}</b>.</p> : null}
      <div className="field">
        <label htmlFor="code">6-digit code</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="000000" className="inp h-14 text-center font-display text-2xl font-extrabold tracking-[.4em]" required autoFocus />
      </div>
      <Go pending="Checking…">Sign in</Go>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState<AuthState, FormData>(forgotPassword, {});
  if (state.sent) {
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-[10px] bg-teal-50 px-3.5 py-3 text-sm text-teal-600">If <b>{state.to}</b> has an account, a reset link is on its way. It works for one hour.</p>
        {state.devLink ? <p className="break-all rounded-[10px] bg-gold-50 px-3.5 py-3 text-[13px] text-[#5e4508]">Developer preview: no email service is connected yet. <Link href={state.devLink.replace(/^https?:\/\/[^/]+/, "")}>Open the reset link</Link></p> : null}
        <Link href="/sign-in" className="text-center text-sm font-semibold no-underline">Back to sign in</Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <ErrorLine text={state.error} />
      <div className="field">
        <label htmlFor="email">Work email</label>
        <input id="email" name="email" type="email" autoComplete="username" placeholder="you@company.ng" defaultValue={state.values?.email} className="inp" required />
      </div>
      <Go pending="Sending…">Send reset link</Go>
    </form>
  );
}

function strength(pw: string): [string, number] {
  let s = 0;
  if (pw.length >= 10) s++;
  if (/[a-z]/i.test(pw) && /\d/.test(pw)) s++;
  if (/[^a-z0-9]/i.test(pw)) s++;
  if (pw.length >= 14) s++;
  return [["Too short", "Weak", "Fair", "Good", "Strong"][s]!, s];
}

function Rules({ pw }: { pw: string }) {
  const rules: Array<[string, boolean]> = [["At least 10 characters", pw.length >= 10], ["Letters and numbers", /[a-z]/i.test(pw) && /\d/.test(pw)], ["At least one symbol", /[^a-z0-9]/i.test(pw)]];
  return (
    <ul className="grid gap-1.5 text-[12.5px]">
      {rules.map(([t, ok]) => <li key={t} className={ok ? "text-teal-600" : "text-muted"}>{ok ? "✓" : "○"} {t}</li>)}
    </ul>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [pw, setPw] = useState("");
  const [state, action] = useActionState<AuthState, FormData>(resetPassword.bind(null, token), {});
  const [label, score] = strength(pw);
  return (
    <form action={action} className="flex flex-col gap-4">
      <ErrorLine text={state.error} />
      <div className="field">
        <label htmlFor="password">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" className="inp" value={pw} onChange={(e) => setPw(e.target.value)} required />
        {pw ? (
          <div className="flex items-center gap-2.5">
            <div className="grid flex-1 grid-cols-4 gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 rounded-full ${i < score ? (score >= 3 ? "bg-teal" : "bg-gold") : "bg-line"}`} />)}</div>
            <span className="text-[12.5px] text-muted">Strength: {label.toLowerCase()}</span>
          </div>
        ) : null}
      </div>
      <div className="field">
        <label htmlFor="confirm">Confirm password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" placeholder="Type it again" className="inp" required />
      </div>
      <Rules pw={pw} />
      <Go pending="Saving…">Save new password</Go>
    </form>
  );
}

export function InviteForm({ token, name, email }: { token: string; name: string; email: string }) {
  const [pw, setPw] = useState("");
  const [state, action] = useActionState<AuthState, FormData>(acceptInvite.bind(null, token), {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <ErrorLine text={state.error} />
      <div className="field">
        <label htmlFor="name">Full name</label>
        <input id="name" name="name" autoComplete="name" defaultValue={state.values?.name ?? name} className="inp" required />
      </div>
      <div className="field">
        <label htmlFor="email">Work email</label>
        <input id="email" type="email" value={email} readOnly className="inp bg-surface" />
        <span className="hint">This is where your sign-in codes go</span>
      </div>
      <div className="field">
        <label htmlFor="password">Create a password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" placeholder="10+ characters" className="inp" value={pw} onChange={(e) => setPw(e.target.value)} required />
      </div>
      {pw ? <Rules pw={pw} /> : null}
      <Go pending="Activating…">Activate my account</Go>
    </form>
  );
}
