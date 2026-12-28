"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Label } from "@/components/form";
import { button } from "@/components/ui";
import { requestReset, setPassword, signIn, type AuthState } from "@/lib/auth-actions";

function Shell({ action, submit, busyLabel, done, children }: { action: (s: AuthState, f: FormData) => Promise<AuthState>; submit: string; busyLabel: string; done?: React.ReactNode; children: React.ReactNode }) {
  const [state, act, busy] = useActionState(action, null);
  if (state?.done) return <div role="status">{done}</div>;
  return (
    <form action={act} className="mt-6 space-y-4">
      {children}
      {state?.message && <p role="alert" className="rounded-md bg-petal px-4 py-3 font-semibold text-burgundy">{state.message}</p>}
      <button disabled={busy} className={button("primary", "w-full")}>{busy ? busyLabel : submit}</button>
    </form>
  );
}
const Input = ({ name, label, ...rest }: { name: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <div><Label htmlFor={name}>{label}</Label><input id={name} name={name} required className="control" {...rest} /></div>
);

export function SignInForm({ next }: { next: string }) {
  return (
    <Shell action={signIn} submit="Sign in" busyLabel="Signing in">
      <input type="hidden" name="next" value={next} />
      <Input name="email" label="Email" type="email" autoComplete="username" />
      <Input name="password" label="Password" type="password" autoComplete="current-password" />
    </Shell>
  );
}
export function ResetRequestForm() {
  return (
    <Shell action={requestReset} submit="Send reset link" busyLabel="Sending" done={<p className="mt-6 rounded-md bg-leaf px-4 py-3">If that email belongs to a partner, a link is on its way. Open it on this device, in this browser.</p>}>
      <Input name="email" label="Email" type="email" autoComplete="username" />
    </Shell>
  );
}
export function NewPasswordForm() {
  return (
    <Shell action={setPassword} submit="Save password" busyLabel="Saving" done={<div className="mt-6 space-y-4"><p className="rounded-md bg-leaf px-4 py-3">Password saved.</p><Link href="/" className={button()}>Go to Home</Link></div>}>
      <Input name="password" label="New password" type="password" autoComplete="new-password" minLength={10} aria-describedby="pw-hint" />
      <p id="pw-hint" className="-mt-2 text-sm text-soft">At least 10 characters. A short sentence works well.</p>
      <Input name="confirm" label="New password again" type="password" autoComplete="new-password" />
    </Shell>
  );
}
