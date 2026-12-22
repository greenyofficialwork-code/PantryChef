"use client";
import { useLang, useT } from "@/components/i18n";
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
import { convertedAmount, withTemperatures } from "@/lib/domain/measure";
import { localizeRecipe, type RecipeTranslation } from "@/lib/domain/translation";
import { languageOf } from "@/lib/i18n/languages";
import { makeT, type T } from "@/lib/i18n/translate";
import { formatQuantity } from "@/lib/domain/units";
import { remainingMs } from "@/lib/timers/engine";
import { timerStore, useTimers } from "@/lib/timers/store";
import { postJson } from "@/lib/upload";
import { soundsFilipino, type Command } from "@/lib/voice/commands";
import { execute, resolvePending, type CookState, type Effect } from "@/lib/voice/execute";
import { spokenExamples } from "@/lib/voice/phrases";
import { speaker, useSpeaker } from "@/lib/voice/speaker";
import { FinishCooking } from "./finish-cooking";
import { TimerCard, TimersSheet } from "./timer-card";
import { useToast } from "./toast";
import { VoiceTips } from "./tutorial";
import { Button, buttonClass, cx, IconButton, Sheet } from "./ui";
import { VoiceSettings } from "./voice-settings";

const ENGLISH = makeT({});

interface Props {
  recipe: RecipeRow;
  servings: number;
  session: CookingSession | null;
  pantry: PantryItem[];
  profile: Profile;
  today: string;
  aiReady: boolean;
  published: RecipeTranslation | null;
}
interface Exchange {
  said: string;
  reply: string;
}
const stepSpeech = (s: RecipeStep, t: T) => `${t("Step {n}.", { n: s.number })} ${s.instruction}${s.temperature ? ` ${t("Temperature:")} ${s.temperature}.` : ""}${s.safety_note ? ` ${s.safety_note}` : ""}`;

export function CookMode({ recipe, servings, session, pantry, profile, today, aiReady, published }: Props) {
  const t = useT();
  const lang = useLang();
  const own = !["en", "fil", "taglish"].includes(lang);
  const translation = (recipe.data.lang ?? "en") === lang ? null : (published ?? recipe.translations[lang] ?? null);
  // The words may be translated. Ingredient keys, amounts and timers are always the original's.
  const data = useMemo(() => localizeRecipe(recipe.data, translation, lang), [recipe.data, translation, lang]);
  /** The voice for recipe text and the voice for replies differ while a recipe isn't translated yet. */
  const speechCode = own ? languageOf(lang).speech : undefined;
  const recipeSpeech = translation ? speechCode : undefined;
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
    startCooking(recipe.id, servings).then((r) => (r.ok ? setSessionId(r.data.id) : toast(t("Your progress isn't being saved right now, but you can keep cooking."), "error")), () => {});
  }, [recipe.id, servings, sessionId, toast, t]);
  useEffect(() => {
    if (!sessionId) return;
    const t = setTimeout(() => saveProgress(sessionId, index).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [sessionId, index]);
  useEffect(() => () => speaker.stop(), []);

  const read = useCallback((i: number) => speaker.say(stepSpeech(steps[i], recipeSpeech ? t : ENGLISH), recipeSpeech), [steps, recipeSpeech, t]);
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
      timerStore.onDone((x) => {
        speaker.say(`${x.name}. ${t("Your cooking timer is complete!")}`, speechCode);
      }),
    [t, speechCode],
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
      const reply = own ? lang : soundsFilipino(said) || (profile.language === "fil" && !/\b(the|what|how|start|next)\b/i.test(said)) ? "fil" : "en";
      const answer = (reply: string) => {
        setExchange({ said, reply });
        memory.current = [...memory.current, { said, reply }].slice(-3);
      };
      const run = (command: Command) => {
        const out = execute(command, state, reply, t);
        pending.current = out.pending;
        perform(out.effects);
        const target = out.effects.find((e) => e.type === "goto");
        answer(out.reply || (out.readStep ? t("Reading the step again.") : ""));
        const readIndex = target?.type === "goto" ? target.index : index;
        if (out.effects.some((e) => e.type === "speech_pause" || e.type === "speech_resume")) return;
        // Moving steps by voice always reads the new step: they asked with their hands full.
        speaker.say(out.readStep && target ? "" : out.reply, speechCode, out.readStep ? { text: stepSpeech(steps[readIndex], recipeSpeech ? t : ENGLISH), lang: recipeSpeech } : undefined);
      };

      const command = resolvePending(pending.current, said, state, lang);
      if (command.type !== "unknown" && command.type !== "cook_with") return run(command);
      pending.current = undefined;

      if (!aiReady) {
        // Without the AI we can still answer substitution questions from the recipe itself.
        const sub = data.substitutions.find((s) => said.toLowerCase().split(/\W+/).some((w) => w.length > 2 && keyMatches(ingredientKey(s.ingredient), ingredientKey(w))));
        const help = sub && /\b(replace|instead|substitute|swap|kapalit|palitan|without|wala)\b/i.test(said)
          ? `${sub.substitute ? t("You can use {substitute} instead of {ingredient}.", { substitute: sub.ratio ? `${sub.substitute} (${sub.ratio})` : sub.substitute, ingredient: sub.ingredient }) : t("{ingredient}: no good substitute", { ingredient: sub.ingredient })} ${sub.effect}`
          : t("I can handle steps, timers and ingredient questions. Open questions need the AI assistant, which isn't connected yet.");
        answer(help);
        speaker.say(help, speechCode);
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
          answer(res.reply || t("Sorry, I didn't catch that."));
          speaker.say(res.reply || t("Sorry, I didn't catch that."), speechCode);
        }
      } catch (e) {
        answer(e instanceof Error ? e.message : t("Something went wrong."));
      } finally {
        setThinking(false);
      }
    },
    [aiReady, data, index, match, pantry, perform, profile.language, recipe.id, servings, steps, today, lang, own, recipeSpeech, speechCode, t],
  );
  const mic = useListening({ lang: languageOf(profile.language).speech, canTranscribe: aiReady, onHeard: handle });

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
  const shown = (m: (typeof match.items)[number]) => { const c = convertedAmount(m.quantity, m.ingredient.unit, m.ingredient.key, profile.units); return c ? ` (${c})` : ""; };
  const listening = mic.status === "listening";

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-paper">
      <header className="flex items-center gap-1 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-6">
        <Link href={`/recipes/${recipe.id}`} aria-label={t("Exit cooking mode. Your progress is saved.")} title={t("Exit (progress is saved)")} className="inline-grid size-11 place-items-center rounded-full text-soft hover:bg-sand/70"><X size={22} /></Link>
        <p className="min-w-0 flex-1 truncate px-1 text-center font-semibold">{data.title}</p>
        <IconButton label={t("Ingredients")} onClick={() => setPanel("ingredients")}><ListChecks size={22} /></IconButton>
        <IconButton label={t("Timers")} onClick={() => setPanel("timers")}><Timer size={22} /></IconButton>
        <IconButton label={t("Voice and screen settings")} onClick={() => setPanel("voice")}><Settings2 size={22} /></IconButton>
      </header>

      <div className="px-5 pt-2 sm:px-8" role="progressbar" aria-label={t("Recipe progress")} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}>
        <div className="flex gap-1">
          {steps.map((s, i) => <button key={s.number} type="button" tabIndex={-1} aria-hidden onClick={() => go(i)} className="flex-1 py-2"><span className={cx("block h-1.5 rounded-full transition-colors", i <= index ? "bg-leaf" : "bg-sand")} /></button>)}
        </div>
      </div>

      <main className="flex-1 overflow-y-auto px-5 pb-6 pt-3 sm:px-8">
        <div key={index} className="rise mx-auto max-w-3xl">
          <p className="font-semibold text-leaf">{t("Step {number} of {n}", { number: step.number, n: steps.length })}</p>
          <h1 className="mt-1 text-2xl text-soft sm:text-3xl">{step.title}</h1>
          <p data-testid="instruction" className="mt-4 text-[1.7rem] font-medium leading-snug sm:text-4xl sm:leading-snug">{withTemperatures(step.instruction, profile.units)}</p>
          {uses.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label={t("Ingredients for this step")}>
              {uses.map((u) => <li key={u.ingredient.key} className="rounded-full bg-card px-4 py-2 shadow-card"><strong>{formatQuantity(u.quantity, u.ingredient.unit)}</strong>{shown(u)} {u.ingredient.name}</li>)}
            </ul>
          )}
          <div className="mt-6">
            {stepTimer ? <TimerCard timer={stepTimer} compact /> : step.timer_seconds ? (
              <button type="button" onClick={() => timerStore.start({ name: step.timer_label!, seconds: step.timer_seconds!, recipeId: recipe.id, recipeTitle: recipe.title, step: step.number })} className="flex min-h-18 w-full items-center justify-center gap-3 rounded-2xl bg-leaf px-6 text-xl font-semibold text-white transition-colors hover:bg-leaf-deep">
                <Timer size={26} />{t("Start {time} timer", { time: formatClock(step.timer_seconds) })}
              </button>
            ) : null}
          </div>
          {(step.temperature || step.doneness_cue || step.safety_note) && (
            <div className="mt-5 space-y-2.5 text-lg">
              {step.temperature && <p><strong>{t("Temperature:")}</strong> {withTemperatures(step.temperature, profile.units)}</p>}
              {step.doneness_cue && <p className="text-soft"><strong className="text-ink">{t("Ready when:")}</strong> {step.doneness_cue}</p>}
              {step.safety_note && <p className="flex gap-3 rounded-2xl bg-honey px-4 py-3 text-honey-ink"><ShieldAlert className="mt-1 shrink-0" size={20} />{withTemperatures(step.safety_note, profile.units)}</p>}
            </div>
          )}
          {others.length > 0 && <div className="mt-6 grid gap-3 sm:grid-cols-2">{others.map((t) => <TimerCard key={t.id} timer={t} compact={t.recipeId === recipe.id} />)}</div>}
        </div>
      </main>

      <footer className="border-t border-line bg-card pb-safe">
        <div className="mx-auto max-w-3xl px-4 pt-3 sm:px-8">
          <div aria-live="polite" className="min-h-6 text-center">
            {mic.problem ? <p className="text-[15px] text-clay">{t(mic.problem)}</p>
              : exchange && !mic.interim ? <p data-testid="voice-reply"><span className="text-sm text-soft">“{exchange.said}”</span><br />{thinking ? <span className="text-soft">{t("Thinking…")}</span> : <strong className="font-semibold">{exchange.reply}</strong>}</p>
              : listening ? <p className="text-[15px] font-semibold text-clay">{mic.muted ? t("Speaking. I'll listen again in a moment.") : mic.interim ? `“${mic.interim}”` : mic.usingRecorder ? t("Recording. Tap the microphone when you're done.") : spokenExamples(lang) ? t("Listening. Try “{a}” or “{b}”.", { a: spokenExamples(lang)![0], b: spokenExamples(lang)![1] }) : t("Listening. Try “next step” or “start mo na yung timer”.")}</p>
              : mic.status === "thinking" ? <p className="text-soft">{t("Working out what you said…")}</p> : null}
          </div>
          {typing && (
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; const v = String(new FormData(f).get("q")).trim(); if (v) void handle(v); f.reset(); }}>
              <input name="q" className="field" autoFocus autoComplete="off" maxLength={500} aria-label={t("Type a command or question")} placeholder={t("Type a command or question")} />
              <IconButton label={t("Send")} type="submit" className="bg-leaf text-white hover:bg-leaf-deep hover:text-white"><Send size={18} /></IconButton>
            </form>
          )}
          <div className="mt-2 flex items-center justify-center gap-1 text-soft">
            {speech.supported && <IconButton label={speech.status === "speaking" ? t("Pause speaking") : speech.status === "paused" ? t("Resume speaking") : t("Read this step aloud")} disabled={!speech.prefs.enabled} onClick={() => (speech.status === "speaking" ? speaker.pause() : speech.status === "paused" ? speaker.resume() : read(index))}>{speech.status === "speaking" ? <Pause size={20} /> : <Play size={20} />}</IconButton>}
            {speech.supported && <IconButton label={t("Repeat this step")} disabled={!speech.prefs.enabled} onClick={() => read(index)}><Repeat size={20} /></IconButton>}
            <IconButton label={typing ? t("Hide keyboard") : t("Type instead")} aria-pressed={typing} onClick={() => setTyping((t) => !t)}><Keyboard size={20} /></IconButton>
            {wake.supported && <IconButton label={awake ? t("Screen stays on. Tap to allow sleep.") : t("Keep the screen on")} aria-pressed={awake} className={wake.held ? "text-leaf" : ""} onClick={() => setAwake((a) => !a)}><Sun size={20} /></IconButton>}
          </div>
          <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 pb-2">
            <Button variant="outline" size="lg" disabled={index === 0} onClick={() => go(index - 1)} className="w-full px-3!"><ArrowLeft size={20} className="rtl:rotate-180" /><span className="max-[360px]:sr-only">{t("Previous")}</span></Button>
            <button
              type="button" aria-pressed={listening} aria-label={listening ? (mic.usingRecorder ? t("Finish recording") : t("Stop listening")) : t("Start voice control")} disabled={mic.status === "thinking"}
              onClick={() => mic.toggle(listenMode)}
              className={cx("grid size-18 place-items-center rounded-full text-white shadow-lift transition-colors", listening ? "listening bg-clay" : "bg-leaf hover:bg-leaf-deep")}
            >
              {listening ? <Mic size={30} /> : mic.problem ? <MicOff size={30} /> : <Mic size={30} />}
            </button>
            {index < steps.length - 1 ? <Button size="lg" onClick={() => go(index + 1)} className="w-full px-3!"><span>{t("Next")}</span><ArrowRight size={20} className="rtl:rotate-180" /></Button> : <Button size="lg" onClick={() => setPanel("finish")} className="w-full px-3!"><Check size={20} />{t("Finish")}</Button>}
          </div>
        </div>
      </footer>

      {panel === "ingredients" && (
        <Sheet title={t("Ingredients for {servings}", { servings })} onClose={() => setPanel(null)}>
          <ul className="divide-y divide-line">
            {match.items.map((i, n) => (
              <li key={n}><label className="flex min-h-13 items-center gap-3 py-2 text-lg has-checked:text-soft has-checked:line-through"><input type="checkbox" className="size-5 accent-leaf" /><span className="flex-1">{i.ingredient.name}{i.ingredient.preparation && <span className="text-base text-soft">, {i.ingredient.preparation}</span>}</span><strong className="font-semibold">{formatQuantity(i.quantity, i.ingredient.unit)}<span className="font-normal text-soft">{shown(i)}</span></strong></label></li>
            ))}
          </ul>
        </Sheet>
      )}
      {panel === "tips" && <VoiceTips onClose={() => { setPanel(null); void finishTutorial("cooking").catch(() => {}); }} />}
      {panel === "timers" && <TimersSheet onClose={() => setPanel(null)} />}
      {panel === "voice" && (
        <Sheet title={t("Voice and screen")} onClose={() => setPanel(null)}>
          <VoiceSettings listenMode={listenMode} onListenMode={(m) => { mic.stop(); setListenMode(m); }} />
          <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
            <Button variant="ghost" onClick={() => setPanel("tips")}><Mic size={18} />{t("What can I say?")}</Button>
            <Button variant="ghost" onClick={async () => { if (sessionId) await abandonCooking(sessionId); setSessionId(null); starting.current = false; setPanel(null); go(0, false); }}><ChefHat size={18} />{t("Start this recipe over")}</Button>
          </div>
        </Sheet>
      )}
      {panel === "finish" && <FinishCooking recipe={recipe} sessionId={sessionId} match={match} onClose={() => setPanel(null)} />}
    </div>
  );
}

export const CookUnavailable = () => {
  const t = useT();
  return <div className="grid h-dvh place-items-center p-6 text-center"><div><h1 className="text-3xl">{t("This recipe isn't here")}</h1><p className="mt-2 text-soft">{t("It may have been deleted.")}</p><Link href="/discover" className={buttonClass("primary", "md", "mt-6")}>{t("Find something to cook")}</Link></div></div>;
};
