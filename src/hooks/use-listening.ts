"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { speaker, useSpeaker } from "@/lib/voice/speaker";

/**
 * Microphone handling for voice commands. Listening only ever begins with a tap, is always visible in the
 * UI, and stops by itself after a quiet spell or when the page is hidden.
 *
 *  - "recognition": the browser's Web Speech API. Tap-to-speak or continuous.
 *  - "recorder": records one short clip and transcribes it on the server. Used where the first is missing.
 */
export type ListenStatus = "off" | "listening" | "thinking";
export type ListenMode = "tap" | "continuous";
const IDLE_MS = 120_000;
const MAX_CLIP_MS = 8000;

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  abort(): void;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;
const recognitionCtor = () => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export function useListening({ lang, canTranscribe, onHeard }: { lang: string; canTranscribe: boolean; onHeard: (text: string) => void }) {
  const [status, setStatus] = useState<ListenStatus>("off");
  const [mode, setMode] = useState<ListenMode>("tap");
  const [interim, setInterim] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [forceRecorder, setForceRecorder] = useState(false);
  const [usingRecorder, setUsingRecorder] = useState(false);
  const finishClip = useRef<() => void>(() => {});
  const speaking = useSpeaker().status === "speaking";

  const heard = useRef(onHeard);
  const session = useRef<{ stop: () => void; mute: (m: boolean) => void } | null>(null);
  useEffect(() => {
    heard.current = onHeard;
  }, [onHeard]);

  const stop = useCallback((reason?: string) => {
    session.current?.stop();
    session.current = null;
    setStatus("off");
    setInterim("");
    if (reason) setProblem(reason);
  }, []);

  const listenWithBrowser = useCallback(
    (Ctor: RecognitionCtor, wanted: ListenMode) => {
      let alive = true;
      let muted = false;
      let language = lang;
      let failures = 0;
      let current: Recognition | null = null;
      let idle: ReturnType<typeof setTimeout>;
      const keepAwake = () => {
        clearTimeout(idle);
        idle = setTimeout(() => stop("I stopped listening after two quiet minutes. Tap the microphone to start again."), IDLE_MS);
      };
      const begin = () => {
        if (!alive || muted || current) return;
        const r = new Ctor();
        const startedAt = Date.now();
        current = r;
        r.lang = language;
        r.continuous = false; // One phrase at a time, restarted below: steadier on Android than native continuous mode.
        r.interimResults = true;
        r.onresult = (e) => {
          if (!alive || muted) return;
          keepAwake();
          failures = 0;
          let text = "";
          let final = false;
          for (let i = e.resultIndex; i < e.results.length; i++) {
            text += e.results[i][0].transcript;
            final ||= e.results[i].isFinal;
          }
          setInterim(final ? "" : text);
          if (final && text.trim()) {
            if (wanted === "tap") stop();
            heard.current(text.trim());
          }
        };
        r.onerror = ({ error }) => {
          if (!alive || error === "aborted" || error === "no-speech") return;
          if (error === "not-allowed") stop("Microphone access is blocked. Allow it in your browser's site settings, or type your command.");
          else if (error === "service-not-allowed") {
            setForceRecorder(true);
            stop(canTranscribe ? "Built-in voice recognition isn't available here. Tap the microphone again to use tap-to-speak." : "Voice recognition isn't available here. You can type your command instead.");
          } else if (error === "audio-capture") stop("No microphone was found. You can type your command instead.");
          else if (error === "language-not-supported" && language !== "en-US") language = "en-US";
          else failures++;
        };
        r.onend = () => {
          current = null;
          if (!alive || muted) return;
          setInterim("");
          if (Date.now() - startedAt < 400) failures++;
          if (failures >= 4) stop("Voice recognition keeps dropping out. Check your connection, or type your command.");
          else if (wanted === "tap") stop();
          else setTimeout(begin, 150);
        };
        try {
          r.start();
        } catch {
          current = null;
        }
      };
      session.current = {
        stop: () => {
          alive = false;
          clearTimeout(idle);
          current?.abort();
        },
        // Don't listen to our own voice.
        mute: (m) => {
          muted = m;
          if (m) {
            current?.abort();
            current = null;
          } else setTimeout(begin, 250);
        },
      };
      keepAwake();
      setStatus("listening");
      begin();
    },
    [canTranscribe, lang, stop],
  );

  const recordClip = useCallback(async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      return setProblem(e instanceof DOMException && e.name === "NotFoundError" ? "No microphone was found. You can type your command instead." : "Microphone access is blocked. Allow it in your browser's site settings, or type your command.");
    }
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    let cancelled = false;
    const release = () => stream.getTracks().forEach((t) => t.stop());
    const limit = setTimeout(() => recorder.state !== "inactive" && recorder.stop(), MAX_CLIP_MS);
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = async () => {
      clearTimeout(limit);
      release();
      if (cancelled) return;
      setStatus("thinking");
      try {
        const type = (recorder.mimeType || "audio/webm").split(";")[0];
        const form = new FormData();
        form.append("audio", new File(chunks, `command.${type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm"}`, { type }));
        const res = await fetch("/api/transcribe", { method: "POST", body: form });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) throw new Error(data.error);
        session.current = null;
        setStatus("off");
        if (data.text?.trim()) heard.current(data.text.trim());
        else setProblem("I didn't catch that. Try again a little closer to the microphone.");
      } catch (e) {
        if (!cancelled) stop((e instanceof Error && e.message) || "I couldn't process that. Please try again.");
      }
    };
    session.current = {
      stop: () => {
        cancelled = true;
        if (recorder.state !== "inactive") recorder.stop();
        release();
      },
      mute: () => {},
    };
    finishClip.current = () => recorder.state !== "inactive" && recorder.stop();
    recorder.start();
    setStatus("listening");
  }, [stop]);

  const start = useCallback(
    (wanted: ListenMode) => {
      setProblem(null);
      session.current?.stop();
      speaker.stop();
      const Ctor = forceRecorder ? undefined : recognitionCtor();
      setMode(Ctor ? wanted : "tap");
      setUsingRecorder(!Ctor);
      if (Ctor) listenWithBrowser(Ctor, wanted);
      else if (canTranscribe && typeof MediaRecorder !== "undefined" && navigator.mediaDevices) void recordClip();
      else setProblem("This browser can't listen for voice commands. Type your command instead, or open PantryChef in Chrome, Edge or Safari.");
    },
    [canTranscribe, forceRecorder, listenWithBrowser, recordClip],
  );

  /** The microphone button: start, send the recording, or stop. */
  const toggle = useCallback(
    (wanted: ListenMode) => {
      if (status === "off") start(wanted);
      else if (status === "listening" && usingRecorder) finishClip.current();
      else stop();
    },
    [start, status, stop, usingRecorder],
  );

  useEffect(() => {
    if (status === "listening") session.current?.mute(speaking);
  }, [speaking, status]);

  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && session.current && stop("I stopped listening because you left the page.");
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      session.current?.stop();
      session.current = null;
    };
  }, [stop]);

  return { status, mode, interim, problem, muted: speaking && status === "listening" && !usingRecorder, usingRecorder, toggle, stop, clearProblem: () => setProblem(null) };
}
