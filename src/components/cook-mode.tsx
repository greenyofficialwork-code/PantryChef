"use client";
import { ArrowLeft, ArrowRight, Check, ChefHat, Keyboard, ListChecks, Mic, MicOff, Pause, Play, Repeat, Send, Settings2, ShieldAlert, Sun, Timer, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { finishTutorial } from "@/app/actions/profile";
import { abandonCooking, saveProgress, startCooking } from "@/app/actions/cooking";
import { useListening, type ListenMode } from "@/hooks/use-listening";
import { useWakeLock } from "@/hooks/use-wake-lock";
import type { CookingSession, PantryItem, Profile, RecipeRow } from "@/lib/data/types";
import { formatClock } from "@/lib/domain/duration";
import { keyMatches, ingredientKey } from "@/lib/domain/catalog";
import { matchRecipe } from "@/lib/domain/matching";
import type { RecipeStep } from "@/lib/domain/recipe";
import { formatQuantity } from "@/lib/domain/units";
import { remainingMs } from "@/lib/timers/engine";
import { timerStore, useTimers } from "@/lib/timers/store";
import { postJson } from "@/lib/upload";
import { soundsFilipino, type Command } from "@/lib/voice/commands";
import { execute, resolvePending, type CookState, type Effect } from "@/lib/voice/execute";
import { speaker, useSpeaker } from "@/lib/voice/speaker";
import { FinishCooking } from "./finish-cooking";
import { TimerCard, TimersSheet } from "./timer-card";
import { useToast } from "./toast";
import { VoiceTips } from "./tutorial";
import { Button, buttonClass, cx, IconButton, Sheet } from "./ui";
import { VoiceSettings } from "./voice-settings";

interface Props {
  recipe: RecipeRow;
  servings: number;
  session: CookingSession | null;
  pantry: PantryItem[];
  profile: Profile;
  today: string;
  aiReady: boolean;
}
interface Exchange {
  said: string;
  reply: string;
}
const stepSpeech = (s: RecipeStep) => `Step ${s.number}. ${s.instruction}${s.temperature ? ` Use ${s.temperature}.` : ""}${s.safety_note ? ` ${s.safety_note}` : ""}`;

export function CookMode({ recipe, servings, session, pantry, profile, today, aiReady }: Props) {
  const data = recipe.data;
  const steps = data.steps;
  const toast = useToast();
  const timers = useTimers();
  const speech = useSpeaker();
  const [index, setIndex] = useState(Math.min(session?.current_step ?? 0, steps.length - 1));
  const [sessionId, setSessionId] = useState(session?.id ?? null);
  const [panel, setPanel] = useState<"ingredients" | "timers" | "voice" | "finish" | "tips" | null>(profile.tutorials_seen.includes("cooking") ? null : "tips");
  const [typing, setTyping] = useState(false);
  const [exchange, setExchange] = useState<Exchange | null>(null);
  const [thinking, setThinking] = useState(false);
  const [listenMode, setListenMode] = useState<ListenMode>("continuous");
  const [awake, setAwake] = useState(true);
  const wake = useWakeLock(awake);
  const step = steps[index];
  const match = useMemo(() => matchRecipe(data, pantry, today, servings), [data, pantry, today, servings]);

  // ── Session: created on arrival, progress saved as you go ─────────────────
  const starting = useRef(false);
  useEffect(() => {
    if (sessionId || starting.current) return;
    starting.current = true;
    startCooking(recipe.id, servings).then((r) => (r.ok ? setSessionId(r.data.id) : toast("Your progress isn't being saved right now, but you can keep cooking.", "error")), () => {});
  }, [recipe.id, servings, sessionId, toast]);
  useEffect(() => {
    if (!sessionId) return;
    const t = setTimeout(() => saveProgress(sessionId, index).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [sessionId, index]);
  useEffect(() => () => speaker.stop(), []);

  const read = useCallback((i: number) => speaker.say(stepSpeech(steps[i])), [steps]);
  const go = useCallback(
    (i: number, aloud = speaker.get().prefs.autoRead) => {
      if (i < 0 || i >= steps.length) return;
      setIndex(i);
      setExchange(null);
      speaker.stop();
      if (aloud) read(i);
    },
    [read, steps.length],
  );

  useEffect(
    () =>
      timerStore.onDone((t) => {
        speaker.say(`${t.name}. Your cooking timer is complete!`);
      }),
    [],
  );

  // ── Voice ─────────────────────────────────────────────────────────────────
  const pending = useRef<Command | undefined>(undefined);
  const memory = useRef<Exchange[]>([]);

  const perform = useCallback(
    (effects: Effect[]) => {
      for (const e of effects) {
        if (e.type === "goto") setIndex(e.index);
        else if (e.type === "timer_new") timerStore.start({ name: e.name, seconds: e.seconds, recipeId: recipe.id, recipeTitle: recipe.title, step: e.step });
        else if (e.type === "timer_op") timerStore.op(e.id, e.op);
        else if (e.type === "timer_adjust") timerStore.adjust(e.id, e.seconds);
        else if (e.type === "timer_dismiss") timerStore.dismissDone();
        else if (e.type === "speech_pause") speaker.pause();
        else if (e.type === "speech_resume") speaker.resume();
        else if (e.type === "finish") setPanel("finish");
      }
    },
    [recipe.id, recipe.title],
  );

  const handle = useCallback(
    async (said: string) => {
      const state: CookState = { recipe: data, recipeId: recipe.id, servings, stepIndex: index, timers: timerStore.get(), pantry, match, today, now: Date.now() };
      const lang = soundsFilipino(said) || (profile.language === "fil" && !/\b(the|what|how|start|next)\b/i.test(said)) ? "fil" : "en";
      const answer = (reply: string) => {
        setExchange({ said, reply });
        memory.current = [...memory.current, { said, reply }].slice(-3);
      };
      const run = (command: Command) => {
        const out = execute(command, state, lang);
        pending.current = out.pending;
        perform(out.effects);
        const target = out.effects.find((e) => e.type === "goto");
        answer(out.reply || (out.readStep ? "Reading the step again." : ""));
        const readIndex = target?.type === "goto" ? target.index : index;
        if (out.effects.some((e) => e.type === "speech_pause" || e.type === "speech_resume")) return;
        // Moving steps by voice always reads the new step: they asked with their hands full.
        speaker.say(out.readStep ? `${target ? "" : out.reply} ${stepSpeech(steps[readIndex])}` : out.reply);
      };

      const command = resolvePending(pending.current, said, state);
      if (command.type !== "unknown" && command.type !== "cook_with") return run(command);
      pending.current = undefined;

      if (!aiReady) {
        // Without the AI we can still answer substitution questions from the recipe itself.
        const sub = data.substitutions.find((s) => said.toLowerCase().split(/\W+/).some((w) => w.length > 2 && keyMatches(ingredientKey(s.ingredient), ingredientKey(w))));
        const reply = sub && /\b(replace|instead|substitute|swap|kapalit|palitan|without|wala)\b/i.test(said)
          ? sub.substitute ? `You can use ${sub.substitute} instead of ${sub.ingredient}${sub.ratio ? `, ${sub.ratio}` : ""}. ${sub.effect}` : `There's no good substitute for ${sub.ingredient}. ${sub.effect}`
          : "I can handle steps, timers and ingredient questions. Open questions need the AI assistant, which isn't connected yet.";
        answer(reply);
        speaker.say(reply);
        return;
      }
      setThinking(true);
      setExchange({ said, reply: "" });
      try {
        const res = await postJson<{ command: Command | null; reply: string }>("/api/assistant/cook", {
          recipeId: recipe.id, transcript: said.slice(0, 500), step: index, servings, history: memory.current,
          timers: state.timers.slice(0, 20).map((t) => ({ name: t.name, status: t.status, secondsLeft: Math.round(remainingMs(t, Date.now()) / 1000) })),
        });
        if (res.command) run(res.command);
        else {
          answer(res.reply || "Sorry, I didn't catch that.");
          speaker.say(res.reply || "Sorry, I didn't catch that.");
        }
      } catch (e) {
        answer(e instanceof Error ? e.message : "Something went wrong.");
      } finally {
        setThinking(false);
      }
    },
    [aiReady, data, index, match, pantry, perform, profile.language, recipe.id, servings, steps, today],
  );
  const mic = useListening({ lang: profile.language === "en" ? "en-US" : "fil-PH", canTranscribe: aiReady, onHeard: handle });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (panel || (e.target as HTMLElement).closest("input, textarea, select")) return;
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, panel]);

  const stepTimer = timers.find((t) => t.recipeId === recipe.id && t.step === step.number);
  const others = timers.filter((t) => t !== stepTimer);
  const uses = match.items.filter((i) => step.ingredient_names.some((n) => ingredientKey(n) === i.ingredient.key));
  const listening = mic.status === "listening";

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-paper">
      <header className="flex items-center gap-1 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-6">
        <Link href={`/recipes/${recipe.id}`} aria-label="Exit cooking mode. Your progress is saved." title="Exit (progress is saved)" className="inline-grid size-11 place-items-center rounded-full text-soft hover:bg-sand/70"><X size={22} /></Link>
        <p className="min-w-0 flex-1 truncate px-1 text-center font-semibold">{recipe.title}</p>
        <IconButton label="Ingredients" onClick={() => setPanel("ingredients")}><ListChecks size={22} /></IconButton>
        <IconButton label="Timers" onClick={() => setPanel("timers")}><Timer size={22} /></IconButton>
        <IconButton label="Voice and screen settings" onClick={() => setPanel("voice")}><Settings2 size={22} /></IconButton>
      </header>

      <div className="px-5 pt-2 sm:px-8" role="progressbar" aria-label="Recipe progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}>
        <div className="flex gap-1">
          {steps.map((s, i) => <button key={s.number} type="button" tabIndex={-1} aria-hidden onClick={() => go(i)} className="flex-1 py-2"><span className={cx("block h-1.5 rounded-full transition-colors", i <= index ? "bg-leaf" : "bg-sand")} /></button>)}
        </div>
      </div>

      <main className="flex-1 overflow-y-auto px-5 pb-6 pt-3 sm:px-8">
        <div key={index} className="rise mx-auto max-w-3xl">
          <p className="font-semibold text-leaf">Step {step.number} of {steps.length}</p>
          <h1 className="mt-1 text-2xl text-soft sm:text-3xl">{step.title}</h1>
          <p data-testid="instruction" className="mt-4 text-[1.7rem] font-medium leading-snug sm:text-4xl sm:leading-snug">{step.instruction}</p>
          {uses.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Ingredients for this step">
              {uses.map((u) => <li key={u.ingredient.key} className="rounded-full bg-card px-4 py-2 shadow-card"><strong>{formatQuantity(u.quantity, u.ingredient.unit)}</strong> {u.ingredient.name}</li>)}
            </ul>
          )}
          <div className="mt-6">
            {stepTimer ? <TimerCard timer={stepTimer} compact /> : step.timer_seconds ? (
              <button type="button" onClick={() => timerStore.start({ name: step.timer_label!, seconds: step.timer_seconds!, recipeId: recipe.id, recipeTitle: recipe.title, step: step.number })} className="flex min-h-18 w-full items-center justify-center gap-3 rounded-2xl bg-leaf px-6 text-xl font-semibold text-white transition-colors hover:bg-leaf-deep">
                <Timer size={26} />Start {formatClock(step.timer_seconds)} timer
              </button>
            ) : null}
          </div>
          {(step.temperature || step.doneness_cue || step.safety_note) && (
            <div className="mt-5 space-y-2.5 text-lg">
              {step.temperature && <p><strong>Temperature:</strong> {step.temperature}</p>}
              {step.doneness_cue && <p className="text-soft"><strong className="text-ink">Ready when:</strong> {step.doneness_cue}</p>}
              {step.safety_note && <p className="flex gap-3 rounded-2xl bg-honey px-4 py-3 text-honey-ink"><ShieldAlert className="mt-1 shrink-0" size={20} />{step.safety_note}</p>}
            </div>
          )}
          {others.length > 0 && <div className="mt-6 grid gap-3 sm:grid-cols-2">{others.map((t) => <TimerCard key={t.id} timer={t} compact={t.recipeId === recipe.id} />)}</div>}
        </div>
      </main>

      <footer className="border-t border-line bg-card pb-safe">
        <div className="mx-auto max-w-3xl px-4 pt-3 sm:px-8">
          <div aria-live="polite" className="min-h-6 text-center">
            {mic.problem ? <p className="text-[15px] text-clay">{mic.problem}</p>
              : exchange && !mic.interim ? <p data-testid="voice-reply"><span className="text-sm text-soft">“{exchange.said}”</span><br />{thinking ? <span className="text-soft">Thinking…</span> : <strong className="font-semibold">{exchange.reply}</strong>}</p>
              : listening ? <p className="text-[15px] font-semibold text-clay">{mic.muted ? "Speaking. I'll listen again in a moment." : mic.interim ? `“${mic.interim}”` : mic.usingRecorder ? "Recording. Tap the microphone when you're done." : "Listening. Try “next step” or “start mo na yung timer”."}</p>
              : mic.status === "thinking" ? <p className="text-soft">Working out what you said…</p> : null}
          </div>
          {typing && (
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; const v = String(new FormData(f).get("q")).trim(); if (v) void handle(v); f.reset(); }}>
              <input name="q" className="field" autoFocus autoComplete="off" maxLength={500} aria-label="Type a command or question" placeholder="Type a command or question" />
              <IconButton label="Send" type="submit" className="bg-leaf text-white hover:bg-leaf-deep hover:text-white"><Send size={18} /></IconButton>
            </form>
          )}
          <div className="mt-2 flex items-center justify-center gap-1 text-soft">
            {speech.supported && <IconButton label={speech.status === "speaking" ? "Pause speaking" : speech.status === "paused" ? "Resume speaking" : "Read this step aloud"} disabled={!speech.prefs.enabled} onClick={() => (speech.status === "speaking" ? speaker.pause() : speech.status === "paused" ? speaker.resume() : read(index))}>{speech.status === "speaking" ? <Pause size={20} /> : <Play size={20} />}</IconButton>}
            {speech.supported && <IconButton label="Repeat this step" disabled={!speech.prefs.enabled} onClick={() => read(index)}><Repeat size={20} /></IconButton>}
            <IconButton label={typing ? "Hide keyboard" : "Type instead"} aria-pressed={typing} onClick={() => setTyping((t) => !t)}><Keyboard size={20} /></IconButton>
            {wake.supported && <IconButton label={awake ? "Screen stays on. Tap to allow sleep." : "Keep the screen on"} aria-pressed={awake} className={wake.held ? "text-leaf" : ""} onClick={() => setAwake((a) => !a)}><Sun size={20} /></IconButton>}
          </div>
          <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 pb-2">
            <Button variant="outline" size="lg" disabled={index === 0} onClick={() => go(index - 1)} className="w-full px-3!"><ArrowLeft size={20} /><span className="max-[360px]:sr-only">Previous</span></Button>
            <button
              type="button" aria-pressed={listening} aria-label={listening ? (mic.usingRecorder ? "Finish recording" : "Stop listening") : "Start voice control"} disabled={mic.status === "thinking"}
              onClick={() => mic.toggle(listenMode)}
              className={cx("grid size-18 place-items-center rounded-full text-white shadow-lift transition-colors", listening ? "listening bg-clay" : "bg-leaf hover:bg-leaf-deep")}
            >
              {listening ? <Mic size={30} /> : mic.problem ? <MicOff size={30} /> : <Mic size={30} />}
            </button>
            {index < steps.length - 1 ? <Button size="lg" onClick={() => go(index + 1)} className="w-full px-3!"><span>Next<span className="max-sm:sr-only"> step</span></span><ArrowRight size={20} /></Button> : <Button size="lg" onClick={() => setPanel("finish")} className="w-full px-3!"><Check size={20} />Finish</Button>}
          </div>
        </div>
      </footer>

      {panel === "ingredients" && (
        <Sheet title={`Ingredients for ${servings}`} onClose={() => setPanel(null)}>
          <ul className="divide-y divide-line">
            {match.items.map((i, n) => (
              <li key={n}><label className="flex min-h-13 items-center gap-3 py-2 text-lg has-checked:text-soft has-checked:line-through"><input type="checkbox" className="size-5 accent-leaf" /><span className="flex-1">{i.ingredient.name}{i.ingredient.preparation && <span className="text-base text-soft">, {i.ingredient.preparation}</span>}</span><strong className="font-semibold">{formatQuantity(i.quantity, i.ingredient.unit)}</strong></label></li>
            ))}
          </ul>
        </Sheet>
      )}
      {panel === "tips" && <VoiceTips onClose={() => { setPanel(null); void finishTutorial("cooking").catch(() => {}); }} />}
      {panel === "timers" && <TimersSheet onClose={() => setPanel(null)} />}
      {panel === "voice" && (
        <Sheet title="Voice and screen" onClose={() => setPanel(null)}>
          <VoiceSettings listenMode={listenMode} onListenMode={(m) => { mic.stop(); setListenMode(m); }} />
          <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
            <Button variant="ghost" onClick={() => setPanel("tips")}><Mic size={18} />What can I say?</Button>
            <Button variant="ghost" onClick={async () => { if (sessionId) await abandonCooking(sessionId); setSessionId(null); starting.current = false; setPanel(null); go(0, false); }}><ChefHat size={18} />Start this recipe over</Button>
          </div>
        </Sheet>
      )}
      {panel === "finish" && <FinishCooking recipe={recipe} sessionId={sessionId} match={match} onClose={() => setPanel(null)} />}
    </div>
  );
}

export const CookUnavailable = () => <div className="grid h-dvh place-items-center p-6 text-center"><div><h1 className="text-3xl">This recipe isn&apos;t here</h1><p className="mt-2 text-soft">It may have been deleted.</p><Link href="/discover" className={buttonClass("primary", "md", "mt-6")}>Find something to cook</Link></div></div>;
