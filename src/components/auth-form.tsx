"use client";
import { useT } from "@/components/i18n";
import Link from "next/link";
import { useActionState } from "react";
import { logIn, requestReset, setPassword, signUp } from "@/app/actions/auth";
import { Button, Field } from "./ui";

const MODES = {
  login: { action: logIn, title: "Welcome back", button: "Log in" },
  signup: { action: signUp, title: "Create your account", button: "Create account" },
  forgot: { action: requestReset, title: "Reset your password", button: "Email me a link" },
  reset: { action: setPassword, title: "Choose a new password", button: "Save password" },
};

export function AuthForm({ mode, next, problem }: { mode: keyof typeof MODES; next?: string; problem?: string }) {
  const t = useT();
  const m = MODES[mode];
  const [state, action, busy] = useActionState(m.action, null);
  const error = state?.error ?? (state ? undefined : problem);
  return (
    <form action={action} className="space-y-4">
      <h1 className="mb-6 text-3xl">{t(m.title)}</h1>
      {error && <p role="alert" className="rounded-xl bg-blush px-4 py-3 text-[#7c3418]">{t(error)}</p>}
      {state?.notice && <p role="status" className="rounded-xl bg-sage px-4 py-3 text-leaf-deep">{state.notice}</p>}
      {mode === "signup" && <Field label={t("Your name")}><input className="field" name="name" autoComplete="given-name" required maxLength={80} /></Field>}
      {mode !== "reset" && <Field label={t("Email")}><input className="field" name="email" type="email" autoComplete="email" required defaultValue={state?.email} key={state?.email} /></Field>}
      {mode !== "forgot" && <Field label={mode === "reset" ? t("New password") : t("Password")} hint={mode === "login" ? undefined : t("At least 8 characters.")}><input className="field" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "login" ? undefined : 8} maxLength={72} /></Field>}
      {next && <input type="hidden" name="next" value={next} />}
      <Button type="submit" size="lg" className="w-full" busy={busy}>{t(m.button)}</Button>
      <div className="flex flex-wrap justify-between gap-2 pt-2 text-[15px] [&_a]:py-1.5 [&_a]:font-semibold [&_a]:text-leaf [&_a]:underline-offset-4 hover:[&_a]:underline">
        {mode === "login" && <><Link href="/signup">{t("Create an account")}</Link><Link href="/forgot-password">{t("Forgot password?")}</Link></>}
        {(mode === "signup" || mode === "forgot") && <Link href="/login">{t("Back to log in")}</Link>}
      </div>
    </form>
  );
}
