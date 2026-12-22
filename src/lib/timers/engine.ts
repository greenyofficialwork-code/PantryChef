/**
 * Pure timer logic. A running timer stores the wall-clock moment it ends, so the time left is always
 * computed, never counted down. That is what keeps it right through background tabs, sleep and reloads.
 */
export interface CookTimer {
  id: string;
  name: string;
  /** Full length in ms, including any time added. */
  duration: number;
  status: "idle" | "running" | "paused" | "done";
  /** Epoch ms when it ends; set only while running, or when it ended if done. */
  endsAt: number | null;
  /** Ms left while idle or paused. */
  remaining: number;
  /** The length "reset" goes back to. */
  original: number;
  recipeId: string | null;
  recipeTitle: string | null;
  step: number | null;
}

export interface NewTimer {
  name: string;
  seconds: number;
  recipeId?: string | null;
  recipeTitle?: string | null;
  step?: number | null;
}

export const MAX_SECONDS = 24 * 3600;
const MIN_MS = 1000;
const MAX_MS = MAX_SECONDS * 1000;
const clamp = (ms: number) => Math.min(MAX_MS, Math.max(MIN_MS, ms));

export const remainingMs = (t: CookTimer, now: number) =>
  t.status === "running" ? Math.max(0, t.endsAt! - now) : t.status === "done" ? 0 : t.remaining;

export function createTimer(input: NewTimer, id: string): CookTimer {
  const ms = clamp(input.seconds * 1000);
  return {
    id,
    name: input.name.trim().slice(0, 60) || "Timer",
    duration: ms,
    original: ms,
    remaining: ms,
    status: "idle",
    endsAt: null,
    recipeId: input.recipeId ?? null,
    recipeTitle: input.recipeTitle ?? null,
    step: input.step ?? null,
  };
}

export type TimerOp = "start" | "pause" | "resume" | "reset" | "restart";

export function applyOp(t: CookTimer, op: TimerOp, now: number): CookTimer {
  switch (op) {
    case "start":
    case "resume":
      if (t.status === "running") return t;
      if (t.status === "done") return applyOp(t, "restart", now);
      return { ...t, status: "running", endsAt: now + t.remaining };
    case "pause":
      if (t.status !== "running") return t;
      return { ...settle(t, now), ...(t.endsAt! > now ? { status: "paused" as const, remaining: t.endsAt! - now, endsAt: null } : {}) };
    case "reset":
      return { ...t, status: "idle", endsAt: null, duration: t.original, remaining: t.original };
    case "restart":
      return { ...t, status: "running", duration: t.original, remaining: t.original, endsAt: now + t.original };
  }
}

/** Add (or, when negative, remove) time. Adding to a finished timer sets it going again for that long. */
export function adjust(t: CookTimer, deltaSeconds: number, now: number): CookTimer {
  const delta = deltaSeconds * 1000;
  if (t.status === "done") {
    if (delta <= 0) return t;
    const ms = clamp(delta);
    return { ...t, status: "running", duration: ms, remaining: ms, endsAt: now + ms };
  }
  const left = clamp(remainingMs(t, now) + delta);
  const duration = Math.max(left, t.duration + delta);
  return t.status === "running" ? { ...t, duration, endsAt: now + left } : { ...t, duration, remaining: left };
}

/** Mark a running timer finished once its end time has passed. */
export const settle = (t: CookTimer, now: number): CookTimer =>
  t.status === "running" && t.endsAt! <= now ? { ...t, status: "done", remaining: 0 } : t;

export function parseStored(json: string | null, now: number): CookTimer[] {
  if (!json) return [];
  try {
    const list = JSON.parse(json);
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (t): t is CookTimer =>
          t && typeof t.id === "string" && typeof t.name === "string" && Number.isFinite(t.duration) && Number.isFinite(t.remaining) &&
          Number.isFinite(t.original) && ["idle", "running", "paused", "done"].includes(t.status) && (t.status !== "running" || Number.isFinite(t.endsAt)),
      )
      // A finished timer from more than 12 hours ago is no use to anyone.
      .filter((t) => !(t.endsAt && t.endsAt < now - 12 * 3600_000));
  } catch {
    return [];
  }
}
