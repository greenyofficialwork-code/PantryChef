"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getLang } from "@/lib/i18n/server";
import { safeNext } from "@/lib/safe-next";
import { supabaseServer } from "@/lib/supabase/server";

export type AuthState = { error?: string; notice?: string; email?: string } | null;
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
const password = z.string().min(8, "Use at least 8 characters.").max(72, "Use 72 characters or fewer.");
const field = (f: FormData, k: string) => String(f.get(k) ?? "");

async function origin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}
const friendly = (e: { code?: string; status?: number }) =>
  ({
    invalid_credentials: "That email and password don't match.",
    email_not_confirmed: "Please confirm your email first. Check your inbox for the link.",
    weak_password: "That password is too easy to guess. Try a longer one.",
    same_password: "Choose a password you haven't used here before.",
    over_email_send_rate_limit: "We just sent you an email. Wait a minute before asking for another.",
    over_request_rate_limit: "Too many attempts. Please wait a few minutes.",
  })[e.code ?? ""] ?? "Something went wrong. Please try again.";

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ name: z.string().trim().min(1, "Tell us what to call you.").max(80), email, password }).safeParse({ name: field(form, "name"), email: field(form, "email"), password: field(form, "password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email: field(form, "email") };
  const v = parsed.data;
  const { data, error } = await (await supabaseServer()).auth.signUp({
    email: v.email, password: v.password,
    options: { data: { display_name: v.name, language: await getLang() }, emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent("/profile?welcome=1")}` },
  });
  // Same message whether or not the address is registered, so accounts can't be discovered.
  if (error && error.code !== "user_already_exists") return { error: friendly(error), email: v.email };
  if (!data.session) return { notice: `If ${v.email} is new to PantryChef, a confirmation link is on its way. Already have an account? Log in or reset your password.` };
  redirect("/profile?welcome=1");
}

export async function logIn(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ email, password: z.string().min(1, "Enter your password.") }).safeParse({ email: field(form, "email"), password: field(form, "password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email: field(form, "email") };
  const { error } = await (await supabaseServer()).auth.signInWithPassword(parsed.data);
  if (error) return { error: friendly(error), email: parsed.data.email };
  redirect(safeNext(form.get("next")));
}

export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = email.safeParse(field(form, "email"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await (await supabaseServer()).auth.resetPasswordForEmail(parsed.data, { redirectTo: `${await origin()}/auth/callback?next=/reset-password` });
  if (error?.code === "over_email_send_rate_limit") return { error: friendly(error) };
  return { notice: `If there's an account for ${parsed.data}, a reset link is on its way. Open it in this browser.` };
}

export async function setPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = password.safeParse(field(form, "password"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await (await supabaseServer()).auth.updateUser({ password: parsed.data });
  if (error) return { error: friendly(error) };
  redirect("/");
}

export async function logOut() {
  await (await supabaseServer()).auth.signOut({ scope: "local" });
  redirect("/login");
}
