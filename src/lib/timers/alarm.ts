"use client";
/** A synthesised kitchen bell, so the alert needs no download and works offline. */
let ctx: AudioContext | null = null;
let loop: ReturnType<typeof setInterval> | undefined;
let stopAt = 0;

/** Browsers only allow sound after a tap, so this runs whenever a timer is started or touched. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

function ring() {
  if (!ctx || ctx.state !== "running") return;
  [0, 0.22, 0.44].forEach((offset) => {
    const at = ctx!.currentTime + offset;
    for (const [freq, level] of [[1046.5, 0.35], [2093, 0.12]]) {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(at);
      osc.stop(at + 0.55);
    }
  });
}

/** Rings until stopped, or for two minutes. */
export function startAlarm() {
  unlockAudio();
  stopAt = Date.now() + 120_000;
  navigator.vibrate?.([300, 150, 300]);
  if (loop) return;
  ring();
  loop = setInterval(() => (Date.now() > stopAt ? stopAlarm() : ring()), 1800);
}
export function stopAlarm() {
  clearInterval(loop);
  loop = undefined;
}
export const isAlarmRinging = () => loop !== undefined;
