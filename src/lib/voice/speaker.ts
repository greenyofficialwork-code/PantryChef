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
let queue: string[] = [];
let lang = "en-US";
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

function chooseVoice() {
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
  const u = new SpeechSynthesisUtterance(queue[0]);
  const voice = chooseVoice();
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? lang;
  u.rate = state.prefs.rate;
  // Some browsers drop the end event. Don't let that leave the microphone muted for good.
  const guard = setTimeout(next, 4000 + (queue[0].length * 110) / state.prefs.rate);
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
  say(text: string) {
    setup();
    if (!canSpeak() || !state.prefs.enabled || !text.trim()) return;
    speechSynthesis.cancel();
    run++;
    lang = soundsFilipino(text) && filipinoWords(text) >= 2 ? "fil-PH" : "en-US";
    queue = text.replace(/°C/g, " degrees Celsius").replace(/°F/g, " degrees Fahrenheit").match(/[^.!?]+(?:[.!?]+(?=\s|$)|\.(?=\d)|$)/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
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
