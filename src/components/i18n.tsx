"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo } from "react";
import { localeTag } from "@/lib/i18n/languages";
import { makeT, type Messages, type T } from "@/lib/i18n/translate";

const Context = createContext<{ t: T; lang: string }>({ t: makeT({}), lang: "en" });
export function I18nProvider({ lang, messages, children }: { lang: string; messages: Messages; children: React.ReactNode }) {
  const value = useMemo(() => ({ lang, t: makeT(messages) }), [lang, messages]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useT = () => useContext(Context).t;
/** A country's name in the reader's language. */
export function useCountryName() {
  const lang = useLang();
  return useMemo(() => { const names = new Intl.DisplayNames(localeTag(lang), { type: "region" }); return (code: string) => names.of(code) ?? code; }, [lang]);
}
export const useLang = () => useContext(Context).lang;

export const rememberLang = (lang: string) => void (document.cookie = `lang=${lang}; path=/; max-age=31536000; samesite=lax`);

/** Signing in on a new device: switch it to the language saved in the profile. */
export function LanguageSync({ saved }: { saved: string }) {
  const lang = useLang();
  const router = useRouter();
  useEffect(() => {
    if (lang === saved) return;
    rememberLang(saved);
    if (document.cookie.includes(`lang=${saved}`)) router.refresh();
  }, [lang, saved, router]);
  return null;
}
