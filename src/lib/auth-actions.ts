"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";

export type AuthState = { message?: string; done?: boolean } | null;

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const input = z.object({ email: z.email(), password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { message: "Enter your email and password" };
  const db = await supabaseServer();
  const { error } = await db.auth.signInWithPassword(input.data);
  if (error) {
    if (error.code === "invalid_credentials") return { message: "That email and password do not match" };
    if (error.status === 429) return { message: "Too many attempts. Wait a few minutes and try again." };
    console.error("Sign in failed", error.code, error.message);
    return { message: "Sign in is not working right now. Try again in a moment." };
  }
  const next = String(form.get("next") ?? "/");
  redirect(/^\/(?![/\\])/.test(next) ? next : "/");
}

export async function signOut() {
  const db = await supabaseServer();
  await db.auth.signOut();
  redirect("/login");
}

export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const email = z.email().safeParse(form.get("email"));
  if (!email.success) return { message: "Enter your email address" };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const db = await supabaseServer();
  const { error } = await db.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${h.get("x-forwarded-proto") ?? "https"}://${host}/auth/confirm?next=/reset-password`,
  });
  if (error) {
    console.error("Reset email failed", error.code, error.message);
    if (error.status === 429) return { message: "A link was sent recently. Wait a few minutes before asking for another." };
    return { message: "The email could not be sent. Ask your partner, or use the Supabase dashboard steps in the setup guide." };
  }
  return { done: true };
}

export async function setPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 10) return { message: "Use at least 10 characters" };
  if (password !== form.get("confirm")) return { message: "The two passwords do not match" };
  const db = await supabaseServer();
  const { error } = await db.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { message: "Choose a password you have not used here before" };
    if (error.code === "weak_password") return { message: "That password is too easy to guess. Try a longer one." };
    if (error.code === "reauthentication_needed" || error.code === "current_password_required") return { message: "Use the Forgot password link to confirm it is you" };
    console.error("Password change failed", error.code, error.message);
    return { message: "The password could not be changed. Open the reset link again." };
  }
  return { done: true };
}
