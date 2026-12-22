"use client";
import type { ListenMode } from "@/hooks/use-listening";
import { speaker, useSpeaker } from "@/lib/voice/speaker";
import { Button, Chip, Field } from "./ui";

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
      <span><span className="block font-semibold">{label}</span>{hint && <span className="block text-sm text-soft">{hint}</span>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-line transition-colors after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-leaf peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-leaf" />
    </label>
  );
}

export function VoiceSettings({ listenMode, onListenMode }: { listenMode?: ListenMode; onListenMode?: (m: ListenMode) => void }) {
  const { prefs, voices, supported } = useSpeaker();
  const sorted = [...voices].sort((a, b) => Number(/^(en|fil|tl)/i.test(b.lang)) - Number(/^(en|fil|tl)/i.test(a.lang)) || a.name.localeCompare(b.name));
  return (
    <div className="space-y-5">
      {onListenMode && (
        <div>
          <p className="mb-2 font-semibold">Microphone</p>
          <div className="flex gap-2">
            <Chip active={listenMode === "continuous"} onClick={() => onListenMode("continuous")}>Keep listening</Chip>
            <Chip active={listenMode === "tap"} onClick={() => onListenMode("tap")}>Tap to speak</Chip>
          </div>
          <p className="mt-2 text-sm text-soft">The microphone is only on while the button glows. It turns off after two quiet minutes or when you leave this page. PantryChef doesn&apos;t keep recordings. Your browser&apos;s own speech service may process what you say.</p>
        </div>
      )}
      {supported ? (
        <>
          <Toggle label="Speak out loud" hint="Read steps and confirm commands" checked={prefs.enabled} onChange={(v) => { if (!v) speaker.stop(); speaker.setPrefs({ enabled: v }); }} />
          <Toggle label="Read each new step" hint="When you tap Next or Previous" checked={prefs.autoRead} onChange={(v) => speaker.setPrefs({ autoRead: v })} />
          <Field label={`Speaking speed: ${prefs.rate.toFixed(1)}×`}><input type="range" min={0.6} max={1.6} step={0.1} value={prefs.rate} onChange={(e) => speaker.setPrefs({ rate: Number(e.target.value) })} className="w-full accent-leaf" /></Field>
          {sorted.length > 0 && (
            <Field label="Voice" hint={voices.some((v) => /^(fil|tl)/i.test(v.lang)) ? undefined : "This device has no Filipino voice installed, so Filipino text is read with another voice."}>
              <select className="field" value={prefs.voiceURI ?? ""} onChange={(e) => speaker.setPrefs({ voiceURI: e.target.value || null })}>
                <option value="">Automatic</option>
                {sorted.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
              </select>
            </Field>
          )}
          <Button variant="outline" size="sm" onClick={() => speaker.say("Step one. Heat the oil, then add the garlic and onion.")}>Test the voice</Button>
        </>
      ) : <p className="text-soft">This browser can&apos;t read text aloud.</p>}
    </div>
  );
}
