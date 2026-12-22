"use client";
import { Globe } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LANGUAGES } from "@/lib/i18n/languages";
import { rememberLang, useLang, useT } from "./i18n";

/** For people who haven't signed in yet. Afterwards the choice lives in the profile. */
export function LanguagePicker() {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  return (
    <div className="mt-4 flex items-center justify-between gap-3 px-2 text-soft">
      <label className="flex items-center gap-2"><Globe size={18} /><span className="sr-only">{t("Language")}</span>
        <select className="min-h-11 bg-transparent font-medium" value={lang} onChange={(e) => { rememberLang(e.target.value); router.refresh(); }}>{LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}</select>
      </label>
      <Link href="/privacy" className="py-2 font-medium underline-offset-4 hover:underline">{t("Privacy")}</Link>
    </div>
  );
}
