"use client";
import { Bell, BellOff, Minus, Pause, Play, Plus, RotateCcw, Timer, X } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { formatClock, formatMinutes } from "@/lib/domain/duration";
import { remainingMs, type CookTimer } from "@/lib/timers/engine";
import { timerStore, useTimerNow, useTimers } from "@/lib/timers/store";
import { Button, cx, Field, IconButton, Sheet } from "./ui";

export function TimerCard({ timer, compact }: { timer: CookTimer; compact?: boolean }) {
  const now = useTimerNow();
  const left = remainingMs(timer, now);
  const done = timer.status === "done";
  const progress = done ? 1 : 1 - left / timer.duration;
  const toggle = () => timerStore.op(timer.id, timer.status === "running" ? "pause" : timer.status === "idle" ? "start" : "resume");
  return (
    <article aria-label={`${timer.name} timer`} data-status={timer.status} className={cx("card relative overflow-hidden p-4", done && "bg-blush")}>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-sand"><div className={cx("h-full transition-[width] duration-300", done ? "bg-clay" : "bg-leaf")} style={{ width: `${progress * 100}%` }} /></div>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-sans text-[15px] font-semibold">{timer.name}</h3>
          {timer.recipeTitle && !compact && (
            <p className="truncate text-sm text-soft">{timer.recipeId ? <Link className="underline-offset-2 hover:underline" href={`/cook/${timer.recipeId}`}>{timer.recipeTitle}{timer.step ? `, step ${timer.step}` : ""}</Link> : timer.recipeTitle}</p>
          )}
        </div>
        <IconButton label={`Remove ${timer.name} timer`} className="-mr-2 -mt-2 size-10" onClick={() => timerStore.remove(timer.id)}><X size={18} /></IconButton>
      </div>
      {done ? (
        <div className="mt-1">
          <p className="font-semibold text-clay">Your cooking timer is complete!</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="danger" onClick={() => timerStore.remove(timer.id)}>Dismiss</Button>
            <Button size="sm" variant="outline" onClick={() => timerStore.op(timer.id, "restart")}><RotateCcw size={16} />Restart</Button>
            <Button size="sm" variant="outline" onClick={() => timerStore.adjust(timer.id, 60)}><Plus size={16} />1 min</Button>
          </div>
        </div>
      ) : (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p role="timer" className={cx("font-display text-4xl tabular-nums", timer.status === "paused" && "text-soft")}>{formatClock(left / 1000)}</p>
          <div className="-mr-2 flex">
            <IconButton label={`Take a minute off ${timer.name}`} onClick={() => timerStore.adjust(timer.id, -60)}><Minus size={20} /></IconButton>
            <IconButton label={`Add a minute to ${timer.name}`} onClick={() => timerStore.adjust(timer.id, 60)}><Plus size={20} /></IconButton>
            <IconButton label={`Reset ${timer.name}`} onClick={() => timerStore.op(timer.id, "reset")}><RotateCcw size={18} /></IconButton>
            <IconButton label={`${timer.status === "running" ? "Pause" : timer.status === "paused" ? "Resume" : "Start"} ${timer.name}`} className="bg-leaf text-white hover:bg-leaf-deep hover:text-white" onClick={toggle}>
              {timer.status === "running" ? <Pause size={20} /> : <Play size={20} />}
            </IconButton>
          </div>
        </div>
      )}
    </article>
  );
}

const noop = () => () => {};
/** Alerts for when the app is in the background. Only offered where the browser supports them. */
export function AlertPermission() {
  const initial = useSyncExternalStore(noop, () => (typeof Notification === "undefined" ? "unsupported" : Notification.permission), () => "loading");
  const [asked, setAsked] = useState<string | null>(null);
  const state = asked ?? initial;
  if (state === "loading") return null;
  if (state === "default")
    return <Button variant="secondary" size="sm" onClick={async () => setAsked(await Notification.requestPermission())}><Bell size={16} />Turn on notifications</Button>;
  return (
    <p className="flex items-start gap-2 text-sm text-soft">
      {state === "granted" ? <Bell size={16} className="mt-0.5 shrink-0" /> : <BellOff size={16} className="mt-0.5 shrink-0" />}
      {state === "granted" ? "Notifications are on. Keep PantryChef open: phones can pause closed or locked apps, so an alert may arrive late." : state === "denied" ? "Notifications are blocked in your browser settings. Timers still ring while PantryChef is open." : "This browser doesn't support notifications here. Timers still ring while PantryChef is open."}
    </p>
  );
}

export function NewTimerForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [h, setH] = useState("0");
  const [m, setM] = useState("10");
  const [s, setS] = useState("0");
  const seconds = (Number(h) || 0) * 3600 + (Number(m) || 0) * 60 + (Number(s) || 0);
  const valid = seconds >= 1 && seconds <= 86400;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!valid) return; timerStore.start({ name: name || `${formatClock(seconds)} timer`, seconds }); onDone(); }}>
      <Field label="Name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rice" maxLength={60} /></Field>
      <div className="grid grid-cols-3 gap-3">
        {([["Hours", h, setH, 24], ["Minutes", m, setM, 599], ["Seconds", s, setS, 59]] as const).map(([label, v, set, max]) => (
          <Field key={label} label={label}><input className="field text-center text-xl tabular-nums" inputMode="numeric" type="number" min={0} max={max} value={v} onFocus={(e) => e.target.select()} onChange={(e) => set(e.target.value)} /></Field>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {[5, 10, 15, 20, 30, 60].map((x) => <Button key={x} size="sm" variant="outline" onClick={() => { setH("0"); setM(String(x)); setS("0"); }}>{formatMinutes(x)}</Button>)}
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={!valid}><Play size={20} />Start timer</Button>
    </form>
  );
}

export function TimersSheet({ onClose }: { onClose: () => void }) {
  const timers = useTimers();
  const [adding, setAdding] = useState(timers.length === 0);
  return (
    <Sheet title={adding ? "New timer" : "Timers"} onClose={onClose}>
      {adding ? (
        <NewTimerForm onDone={() => setAdding(false)} />
      ) : (
        <div className="space-y-3">
          {timers.map((t) => <TimerCard key={t.id} timer={t} />)}
          {!timers.length && <p className="py-4 text-center text-soft">No timers right now.</p>}
          <Button variant="outline" className="w-full" onClick={() => setAdding(true)}><Plus size={18} />New timer</Button>
          <AlertPermission />
        </div>
      )}
    </Sheet>
  );
}

/** Floating pill showing the next timer to finish, on every page. */
export function TimerDock() {
  const timers = useTimers();
  const now = useTimerNow();
  const [open, setOpen] = useState(false);
  const done = timers.filter((t) => t.status === "done");
  const next = timers.filter((t) => t.status !== "done").sort((a, b) => Number(b.status === "running") - Number(a.status === "running") || remainingMs(a, now) - remainingMs(b, now))[0];
  return (
    <>
      {timers.length > 0 && (
        <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-30 flex flex-col items-end gap-2 lg:bottom-6">
          {done.length > 0 && (
            <div role="alert" className="card rise flex items-center gap-3 bg-blush py-3 pl-5 pr-3 shadow-lift">
              <p><strong className="block">{done.map((t) => t.name).join(", ")}</strong>Your cooking timer is complete!</p>
              <Button size="sm" variant="danger" onClick={timerStore.dismissDone}>Dismiss</Button>
            </div>
          )}
          <button type="button" onClick={() => setOpen(true)} className="flex min-h-13 items-center gap-2.5 rounded-full bg-ink px-5 font-semibold text-card shadow-lift">
            <Timer size={20} />
            <span className="max-w-32 truncate">{next?.name ?? "Timers"}</span>
            {next && <span className="tabular-nums">{formatClock(remainingMs(next, now) / 1000)}</span>}
            {timers.length > 1 && <span className="rounded-full bg-card/20 px-2 text-sm">{timers.length}</span>}
          </button>
        </div>
      )}
      {open && <TimersSheet onClose={() => setOpen(false)} />}
    </>
  );
}
