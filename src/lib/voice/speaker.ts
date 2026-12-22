"use client";
import { useSyncExternalStore } from "react";
import { soundsFilipino } from "./commands";

/**
 * Text-to-speech. Text is spoken a sentence at a time, and pause/resume restarts the current sentence:
 * the browser's own pause is unreliable on Android and stalls on long text in Chrome.
 */
export interface VoicePrefs {
  enabled: boolean;
  autoRead: boolean;
  rate: number;
  voiceURI: string | null;
}
const PREFS_KEY = "pantrychef:voice";
const DEFAULTS: VoicePrefs = { enabled: true, autoRead: true, rate: 1, voiceURI: null };

interface State {
  supported: boolean;
  status: "idle" | "speaking" | "paused";
  prefs: VoicePrefs;
  voices: SpeechSynthesisVoice[];
}
const SERVER: State = { supported: false, status: "idle", prefs: DEFAULTS, voices: [] };
let state: State = SERVER;
/** Sentences still to be read, each with the language to read it in. */
let queue: { text: string; lang: string }[] = [];
/** Increases with every new utterance, so late callbacks from a cancelled one are ignored. */
let run = 0;
let ready = false;
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

function setup() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  try {
    state = { ...state, prefs: { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") } };
  } catch {
    // Unreadable preferences: use the defaults.
  }
  if (!canSpeak()) return;
  const load = () => set({ voices: speechSynthesis.getVoices() });
  state = { ...state, supported: true, voices: speechSynthesis.getVoices() };
  speechSynthesis.addEventListener?.("voiceschanged", load);
}

function chooseVoice(lang: string) {
  const chosen = state.voices.find((v) => v.voiceURI === state.prefs.voiceURI);
  const base = lang.slice(0, 3).replace("-", "");
  const matches = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().startsWith(base) || (base === "fil" && v.lang.toLowerCase().startsWith("tl"));
  // A hand-picked voice wins, unless it can't pronounce this language and another one can.
  if (chosen && (matches(chosen) || !state.voices.some(matches))) return chosen;
  return state.voices.find((v) => matches(v) && v.default) ?? state.voices.find(matches) ?? null;
}

function speakNext(id: number) {
  if (id !== run) return;
  if (!queue.length) return set({ status: "idle" });
  const u = new SpeechSynthesisUtterance(queue[0].text);
  const voice = chooseVoice(queue[0].lang);
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? queue[0].lang;
  u.rate = state.prefs.rate;
  // Some browsers drop the end event. Don't let that leave the microphone muted for good.
  const guard = setTimeout(next, 4000 + (queue[0].text.length * (/[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(queue[0].text) ? 280 : 110)) / state.prefs.rate);
  function next() {
    clearTimeout(guard);
    if (id !== run) return;
    queue = queue.slice(1);
    speakNext(id);
  }
  u.onend = next;
  u.onerror = next;
  speechSynthesis.speak(u);
}

export const speaker = {
  /** `lang` is a speech code such as "es-ES". Without it, English or Filipino is worked out from the words. */
  say(text: string, lang?: string, then?: { text: string; lang?: string }) {
    setup();
    if (!canSpeak() || !state.prefs.enabled || !(text + (then?.text ?? "")).trim()) return;
    speechSynthesis.cancel();
    run++;
    queue = [...sentences(text, lang), ...(then ? sentences(then.text, then.lang) : [])];
    set({ status: "speaking" });
    speakNext(run);
  },
  pause() {
    if (state.status !== "speaking") return;
    run++;
    speechSynthesis.cancel();
    set({ status: "paused" });
  },
  resume() {
    if (state.status !== "paused") return;
    run++;
    set({ status: "speaking" });
    speakNext(run);
  },
  stop() {
    run++;
    queue = [];
    if (canSpeak()) speechSynthesis.cancel();
    if (state.status !== "idle") set({ status: "idle" });
  },
  setPrefs(patch: Partial<VoicePrefs>) {
    setup();
    set({ prefs: { ...state.prefs, ...patch } });
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs));
    } catch {
      // Not saved, but still applies until the page closes.
    }
  },
  get: () => (setup(), state),
};

function sentences(text: string, code?: string) {
  const lang = code ?? (soundsFilipino(text) && filipinoWords(text) >= 2 ? "fil-PH" : "en-US");
  const plain = /^(en|fil)/.test(lang) ? text.replace(/°C/g, " degrees Celsius").replace(/°F/g, " degrees Fahrenheit") : text;
  return (plain.match(/[^.!?。！？।؟]+(?:[。！？।؟]+|[.!?]+(?=\s|$)|\.(?=\d)|$)/g) ?? [plain]).map((s) => ({ text: s.trim(), lang })).filter((s) => s.text);
}
const filipinoWords = (t: string) => (t.toLowerCase().match(/\b(ang|ng|mga|na|sa|mo|yung|hanggang|ilagay|lutuin|pakuluan|haluin|ka|pa|ito|nang)\b/g) ?? []).length;

export const useSpeaker = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    speaker.get,
    () => SERVER,
  );
