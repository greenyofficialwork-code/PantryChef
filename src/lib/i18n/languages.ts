/**
 * Languages the interface can use. To add one: add a line here, a messages file beside this one, a row in the
 * `languages` table, and (for hands-free cooking) its phrases in lib/voice/phrases.ts.
 */
export interface Language { code: string; name: string; native: string; speech: string; rtl?: boolean }
export const LANGUAGES: Language[] = [
  { code: "en", name: "English", native: "English", speech: "en-US" },
  { code: "fil", name: "Filipino", native: "Filipino", speech: "fil-PH" },
  { code: "taglish", name: "Taglish", native: "Taglish", speech: "fil-PH" },
  { code: "es", name: "Spanish", native: "Español", speech: "es-ES" },
  { code: "fr", name: "French", native: "Français", speech: "fr-FR" },
  { code: "de", name: "German", native: "Deutsch", speech: "de-DE" },
  { code: "it", name: "Italian", native: "Italiano", speech: "it-IT" },
  { code: "ja", name: "Japanese", native: "日本語", speech: "ja-JP" },
  { code: "ko", name: "Korean", native: "한국어", speech: "ko-KR" },
  { code: "zh", name: "Chinese", native: "简体中文", speech: "zh-CN" },
  { code: "ar", name: "Arabic", native: "العربية", speech: "ar-SA", rtl: true },
  { code: "pt", name: "Portuguese", native: "Português", speech: "pt-BR" },
  { code: "hi", name: "Hindi", native: "हिन्दी", speech: "hi-IN" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia", speech: "id-ID" },
  { code: "th", name: "Thai", native: "ไทย", speech: "th-TH" },
  { code: "vi", name: "Vietnamese", native: "Tiếng Việt", speech: "vi-VN" },
];
export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code) as [string, ...string[]];
export const languageOf = (code: string) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
/** The tag browsers understand for dates, numbers and country names. */
export const localeTag = (code: string) => (code === "taglish" ? "en-PH" : languageOf(code).speech);

/** Best supported match for an Accept-Language header or navigator.language. */
export function negotiate(header: string | null | undefined): string {
  for (const part of (header ?? "").split(",")) {
    const base = part.split(";")[0].trim().toLowerCase().split("-")[0];
    const code = base === "tl" ? "fil" : base === "in" ? "id" : base;
    if (LANGUAGES.some((l) => l.code === code)) return code;
  }
  return "en";
}
