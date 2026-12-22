"use client";
import { useTimers } from "@/lib/timers/store";
import { TimerCard } from "./timer-card";

export function ActiveTimers() {
  const timers = useTimers();
  if (!timers.length) return null;
  return (
    <section aria-labelledby="timers-h">
      <h2 id="timers-h" className="mb-3 text-2xl">On the stove</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{timers.map((t) => <TimerCard key={t.id} timer={t} />)}</div>
    </section>
  );
}
