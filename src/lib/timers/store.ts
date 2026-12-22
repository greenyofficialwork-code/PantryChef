"use client";
import { useEffect, useSyncExternalStore } from "react";
import { adjust, applyOp, createTimer, parseStored, settle, type CookTimer, type NewTimer, type TimerOp } from "./engine";
import { startAlarm, stopAlarm, unlockAudio } from "./alarm";

/**
 * App-wide timers. State lives here, is saved to localStorage on every change, and stays in step across
 * tabs. A worker provides the heartbeat because browsers throttle page timers in background tabs; the
 * actual time left always comes from the clock.
 */
const EMPTY: CookTimer[] = [];
let timers: CookTimer[] = EMPTY;
let key: string | null = null;
let now = 0;
const listeners = new Set<() => void>();
const doneListeners = new Set<(t: CookTimer) => void>();
let worker: Worker | null = null;
let fallback: ReturnType<typeof setInterval> | undefined;

const emit = () => listeners.forEach((l) => l());

function beat() {
  now = Date.now();
  const next = timers.map((t) => settle(t, now));
  const finished = next.filter((t, i) => t !== timers[i]);
  if (finished.length) {
    commit(next);
    finished.forEach(announce);
  } else emit();
}

function heartbeat() {
  const needed = timers.some((t) => t.status === "running");
  if (needed && !worker && !fallback) {
    try {
      const src = URL.createObjectURL(new Blob(["setInterval(()=>postMessage(0),250)"], { type: "text/javascript" }));
      worker = new Worker(src);
      URL.revokeObjectURL(src);
      worker.onmessage = beat;
    } catch {
      fallback = setInterval(beat, 250);
    }
  } else if (!needed) {
    worker?.terminate();
    worker = null;
    clearInterval(fallback);
    fallback = undefined;
  }
}

function commit(next: CookTimer[], persist = true) {
  timers = next;
  now = Date.now();
  if (persist && key) {
    try {
      localStorage.setItem(key, JSON.stringify(timers));
    } catch {
      // Private browsing or full storage: timers still work until the page closes.
    }
  }
  if (!timers.some((t) => t.status === "done")) stopAlarm();
  heartbeat();
  emit();
}

function announce(t: CookTimer) {
  startAlarm();
  doneListeners.forEach((l) => l(t));
  if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.visibilityState !== "visible") {
    const options = { body: "Your cooking timer is complete!", tag: t.id, icon: "/icons/icon-192.png", requireInteraction: true, data: { url: t.recipeId ? `/cook/${t.recipeId}` : "/" } };
    navigator.serviceWorker?.getRegistration().then((r) => (r ? r.showNotification(t.name, options) : void new Notification(t.name, options))).catch(() => {});
  }
}

const update = (id: string, fn: (t: CookTimer) => CookTimer) => commit(timers.map((t) => (t.id === id ? fn(t) : t)));

export const timerStore = {
  /** Load this user's timers. Any that ended while the app was closed show as complete straight away. */
  init(userId: string) {
    const k = `pantrychef:timers:${userId}`;
    if (key === k) return;
    key = k;
    commit(parseStored(localStorage.getItem(k), Date.now()), false);
    beat();
  },
  start(input: NewTimer): CookTimer {
    unlockAudio();
    const t = applyOp(createTimer(input, crypto.randomUUID()), "start", Date.now());
    commit([...timers, t]);
    return t;
  },
  op(id: string, op: TimerOp) {
    unlockAudio();
    update(id, (t) => applyOp(t, op, Date.now()));
  },
  adjust(id: string, seconds: number) {
    unlockAudio();
    update(id, (t) => adjust(t, seconds, Date.now()));
  },
  remove: (id: string) => commit(timers.filter((t) => t.id !== id)),
  /** Silence and clear every finished timer. */
  dismissDone: () => commit(timers.filter((t) => t.status !== "done")),
  get: () => timers,
  onDone(fn: (t: CookTimer) => void) {
    doneListeners.add(fn);
    return () => void doneListeners.delete(fn);
  },
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useTimers = () => useSyncExternalStore(subscribe, () => timers, () => EMPTY);
/** The current time, refreshed while any timer is running. */
export const useTimerNow = () => useSyncExternalStore(subscribe, () => now, () => 0);

export function TimerInit({ userId }: { userId: string }) {
  useEffect(() => {
    timerStore.init(userId);
    const onStorage = (e: StorageEvent) => e.key === key && commit(parseStored(e.newValue, Date.now()), false);
    const onVisible = () => document.visibilityState === "visible" && beat();
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId]);
  return null;
}
