"use client";
import { useEffect, useState, useSyncExternalStore } from "react";

/** Keeps the screen on while `wanted`. Re-acquired when returning to the page, as browsers release it. */
export function useWakeLock(wanted: boolean) {
  const supported = useSyncExternalStore(() => () => {}, () => "wakeLock" in navigator, () => false);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!wanted || !supported) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const acquire = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const l = await navigator.wakeLock.request("screen");
        if (done) return void l.release();
        lock = l;
        setHeld(true);
        l.addEventListener("release", () => setHeld(false));
      } catch {
        // Low battery mode can refuse; the screen just behaves normally.
      }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, [wanted, supported]);
  return { supported, held };
}
