"use client";
import { useLang, useT } from "@/components/i18n";
import type { ListenMode } from "@/hooks/use-listening";
import { languageOf } from "@/lib/i18n/languages";
import { speaker, useSpeaker } from "@/lib/voice/speaker";
import { Button, Chip, Field } from "./ui";

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
      <span><span className="block font-semibold">{label}</span>{hint && <span className="block text-sm text-soft">{hint}</span>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-line transition-colors after:absolute after:start-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-leaf peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-leaf" />
    </label>
  );
}

export function VoiceSettings({ listenMode, onListenMode }: { listenMode?: ListenMode; onListenMode?: (m: ListenMode) => void }) {
  const t = useT();
  const { prefs, voices, supported } = useSpeaker();
  const lang = useLang();
  const code = languageOf(lang).speech.slice(0, 3).replace("-", "");
  const mine = new RegExp(code === "fil" ? "^(fil|tl)" : `^${code}`, "i");
  const sorted = [...voices].sort((a, b) => Number(mine.test(b.lang)) - Number(mine.test(a.lang)) || a.name.localeCompare(b.name));
  return (
    <div className="space-y-5">
      {onListenMode && (
        <div>
          <p className="mb-2 font-semibold">{t("Microphone")}</p>
          <div className="flex gap-2">
            <Chip active={listenMode === "continuous"} onClick={() => onListenMode("continuous")}>{t("Keep listening")}</Chip>
            <Chip active={listenMode === "tap"} onClick={() => onListenMode("tap")}>{t("Tap to speak")}</Chip>
          </div>
          <p className="mt-2 text-sm text-soft">{t("The microphone is only on while the button glows. It turns off after two quiet minutes or when you leave this page. PantryChef doesn't keep recordings. Your browser's own speech service may process what you say.")}</p>
        </div>
      )}
      {supported ? (
        <>
          <Toggle label={t("Speak out loud")} hint={t("Read steps and confirm commands")} checked={prefs.enabled} onChange={(v) => { if (!v) speaker.stop(); speaker.setPrefs({ enabled: v }); }} />
          <Toggle label={t("Read each new step")} hint={t("When you tap Next or Previous")} checked={prefs.autoRead} onChange={(v) => speaker.setPrefs({ autoRead: v })} />
          <Field label={t("Speaking speed: {n}×", { n: prefs.rate.toFixed(1) })}><input type="range" min={0.6} max={1.6} step={0.1} value={prefs.rate} onChange={(e) => speaker.setPrefs({ rate: Number(e.target.value) })} className="w-full accent-leaf" /></Field>
          {sorted.length > 0 && (
            <Field label={t("Voice")} hint={voices.some((v) => mine.test(v.lang)) ? undefined : t("This device has no voice for your language, so text is read with another voice.")}>
              <select className="field" value={prefs.voiceURI ?? ""} onChange={(e) => speaker.setPrefs({ voiceURI: e.target.value || null })}>
                <option value="">{t("Automatic")}</option>
                {sorted.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
              </select>
            </Field>
          )}
          <Button variant="outline" size="sm" onClick={() => speaker.say(t("Step one. Heat the oil, then add the garlic and onion."), ["en", "fil", "taglish"].includes(lang) ? undefined : languageOf(lang).speech)}>{t("Test the voice")}</Button>
        </>
      ) : <p className="text-soft">{t("This browser can't read text aloud.")}</p>}
    </div>
  );
}
