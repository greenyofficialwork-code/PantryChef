import { ingredientKey, keyMatches, slug } from "../domain/catalog";
import { formatClock, spokenDuration } from "../domain/duration";
import type { PantryLike, RecipeMatch } from "../domain/matching";
import type { RecipeData } from "../domain/recipe";
import { localeTag } from "../i18n/languages";
import { fill, makeT, type T, type Vars } from "../i18n/translate";
import { isExpired } from "../domain/expiry";
import { UNITS, formatQuantity, scaleQuantity, toUnit } from "../domain/units";
import { remainingMs, type CookTimer } from "../timers/engine";
import { type Command, normalizeSpeech, parseCommand } from "./commands";
import { heardDuration, parseSpoken } from "./phrases";

/** "en", "fil", or any other interface language code. */
export type Lang = string;
const builtIn = (lang: Lang) => lang === "en" || lang === "fil";

export interface CookState {
  recipe: RecipeData;
  recipeId: string;
  servings: number;
  stepIndex: number;
  timers: CookTimer[];
  pantry: PantryLike[];
  match: RecipeMatch;
  today: string;
  now: number;
}

/** What the app must do. The UI performs these; nothing here has side effects. */
export type Effect =
  | { type: "goto"; index: number }
  | { type: "timer_new"; name: string; seconds: number; step: number | null }
  | { type: "timer_op"; id: string; op: "start" | "pause" | "resume" | "reset" | "restart" }
  | { type: "timer_adjust"; id: string; seconds: number }
  | { type: "timer_dismiss" }
  | { type: "speech_pause" }
  | { type: "speech_resume" }
  | { type: "finish" };

export interface Outcome {
  reply: string;
  effects: Effect[];
  /** Read the step that is current after the effects run. */
  readStep?: boolean;
  /** Set when we asked the user something; the next utterance may answer it. */
  pending?: Command;
}

const list = (names: string[], lang: Lang, joiner?: string) => {
  if (!builtIn(lang)) return new Intl.ListFormat(localeTag(lang), { type: joiner ? "disjunction" : "conjunction" }).format(names);
  const and = joiner ?? (lang === "fil" ? "at" : "and");
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}`;
};

/** Quantity phrased for speech: "2 tablespoons", not "2 tbsp". */
export function spokenQuantity(quantity: number | null, unit: string | null, lang: Lang = "en") {
  if (!builtIn(lang)) return formatQuantity(quantity, unit);
  const long: Record<string, string> = { g: "grams", kg: "kilos", ml: "milliliters", L: "liters", tbsp: "tablespoons", tsp: "teaspoons", oz: "ounces", lb: "pounds", pc: "piece", pcs: "pieces" };
  return formatQuantity(quantity, unit).replace(/\b(g|kg|ml|L|tbsp|tsp|oz|lb|pcs?)$/, (u) => {
    const w = long[u];
    const u2 = toUnit(unit);
    return quantity != null && quantity <= 1 && u2 && UNITS[u2].dim !== "pcs" ? w.replace(/s$/, "") : w;
  });
}

const tokens = (s: string) => new Set(slug(s).split(" ").filter((w) => w.length > 1));
function namesOverlap(query: string, label: string) {
  if (ingredientKey(query) === ingredientKey(label)) return true;
  const l = tokens(label);
  return [...tokens(query)].some((w) => l.has(w) || [...l].some((x) => ingredientKey(x) === ingredientKey(w)));
}

type Resolved = { kind: "one"; timer: CookTimer } | { kind: "none" } | { kind: "many"; timers: CookTimer[] };
function pick(pool: CookTimer[], name: string | undefined, step: number): Resolved {
  let c = pool;
  if (name) c = pool.filter((t) => namesOverlap(name, t.name));
  if (!c.length) return { kind: "none" };
  if (c.length === 1) return { kind: "one", timer: c[0] };
  // Without a name, a timer that belongs to the step on screen is not assumed when others could be meant.
  if (name) {
    const here = c.filter((t) => t.step === step);
    if (here.length === 1) return { kind: "one", timer: here[0] };
  }
  return { kind: "many", timers: c };
}

export function execute(command: Command, s: CookState, lang: Lang, t: T = makeT({})): Outcome {
  const L = (en: string, fil: string, vars?: Vars) => (lang === "fil" ? fill(fil, vars) : lang === "en" ? fill(en, vars) : t(en, vars));
  const say = (reply: string, effects: Effect[] = [], extra: Partial<Outcome> = {}): Outcome => ({ reply, effects, ...extra });
  const steps = s.recipe.steps;
  const step = steps[s.stepIndex];
  const dur = (sec: number) => spokenDuration(sec, lang);
  /** As an adjective: "15-minute", "1-hour and 30-minute". */
  const durAdj = (sec: number) => (builtIn(lang) ? spokenDuration(sec).replace(/(\d+) (hour|minute|second)s?/g, "$1-$2") : dur(sec));

  const which = (timers: CookTimer[], verb: [string, string]): Outcome =>
    say(!builtIn(lang) ? t("Which timer: {names}?", { names: list(timers.map((x) => x.name), lang, "or") }) : L("Which timer should I {n}: {names}?", "Aling timer ang {n2}: {names2}?", { n: verb[0], names: list(timers.map((t) => t.name), lang, "or"), n2: verb[1], names2: list(timers.map((t) => t.name), lang, "o") }), [], { pending: command });
  const noTimer = (name?: string) =>
    say(name ? L("I can't find a {name} timer.", "Wala akong makitang timer para sa {name}.", { name }) : L("There's no timer for that right now.", "Walang timer para diyan ngayon."));

  switch (command.type) {
    case "next":
      return s.stepIndex >= steps.length - 1
        ? say(L("That was the last step. Say “finish cooking” when you're done.", "Iyon na ang huling hakbang. Sabihin ang “finish cooking” kapag tapos ka na."))
        : say(L("Moving to the next step.", "Sa susunod na hakbang."), [{ type: "goto", index: s.stepIndex + 1 }], { readStep: true });
    case "previous":
      return s.stepIndex === 0
        ? say(L("You're on the first step.", "Nasa unang hakbang ka na."))
        : say(L("Going back one step.", "Balik tayo ng isang hakbang."), [{ type: "goto", index: s.stepIndex - 1 }], { readStep: true });
    case "goto":
      return command.step >= 1 && command.step <= steps.length
        ? say(L("Going to step {step}.", "Punta tayo sa step {step}.", { step: command.step }), [{ type: "goto", index: command.step - 1 }], { readStep: true })
        : say(L("This recipe has {length} steps.", "{length} lang ang hakbang ng recipe na ito.", { length: steps.length }));
    case "repeat":
      return say("", [], { readStep: true });
    case "what_next": {
      const n = steps[s.stepIndex + 1];
      return say(n ? L("After this: {instruction}", "Pagkatapos nito: {instruction}", { instruction: n.instruction }) : L("This is the last step. After this, it's ready to serve.", "Ito na ang huling hakbang. Pagkatapos nito, pwede nang ihain."));
    }

    case "timer_start": {
      const { name, seconds } = command;
      const fromStep = (i: number): Outcome => {
        const st = steps[i];
        const label = st.timer_label ?? st.title;
        const existing = s.timers.find((t) => t.recipeId === s.recipeId && t.step === st.number);
        if (existing?.status === "running")
          return say(L("The {label} timer is already running, with {time} left.", "Tumatakbo na ang {label} timer, {time} pa.", { label, time: dur(remainingMs(existing, s.now) / 1000) }));
        const text = L("Your {length} timer has started.", "Nagsimula na ang {time} na timer.", { length: durAdj(st.timer_seconds!), time: dur(st.timer_seconds!) });
        if (existing?.status === "paused")
          return say(L("Resuming the {label} timer.", "Itinutuloy ang {label} timer.", { label }), [{ type: "timer_op", id: existing.id, op: "resume" }]);
        return existing
          ? say(text, [{ type: "timer_op", id: existing.id, op: "restart" }])
          : say(text, [{ type: "timer_new", name: label, seconds: st.timer_seconds!, step: st.number }]);
      };

      if (name) {
        const byStep = [s.stepIndex, ...steps.keys()].filter((i, n, a) => a.indexOf(i) === n && steps[i].timer_seconds && namesOverlap(name, steps[i].timer_label ?? steps[i].title));
        const exact = seconds ? byStep.filter((i) => steps[i].timer_seconds === seconds) : byStep;
        if (exact.length === 1 || (exact.length && exact[0] === s.stepIndex)) return fromStep(exact[0]);
        const waiting = pick(s.timers.filter((t) => t.status !== "running"), name, step.number);
        if (!seconds && waiting.kind === "one")
          return say(L("The {name} timer is running.", "Tumatakbo na ang {name} timer.", { name: waiting.timer.name }), [{ type: "timer_op", id: waiting.timer.id, op: "start" }]);
        if (!seconds && exact.length > 1)
          return say(L("Steps {names} both use a {name} timer. How long should it be?", "May {name} timer sa step {names}. Gaano katagal?", { names: list(exact.map((i) => String(i + 1)), lang), name }), [], { pending: command });
        const label = name[0].toUpperCase() + name.slice(1);
        if (seconds) return say(L("Your {length} {name} timer has started.", "Nagsimula na ang {time} na {name} timer.", { length: durAdj(seconds), name, time: dur(seconds) }), [{ type: "timer_new", name: label, seconds, step: null }]);
        return say(L("How long should the {name} timer be?", "Gaano katagal ang {name} timer?", { name }), [], { pending: command });
      }
      if (step.timer_seconds && (!seconds || seconds === step.timer_seconds)) return fromStep(s.stepIndex);
      if (seconds) {
        const same = steps.findIndex((x) => x.timer_seconds === seconds);
        if (same >= 0) return fromStep(same);
        return say(L("Your {length} timer has started.", "Nagsimula na ang {time} na timer.", { length: durAdj(seconds), time: dur(seconds) }), [{ type: "timer_new", name: builtIn(lang) ? `${formatClock(seconds)} timer` : formatClock(seconds), seconds, step: null }]);
      }
      const waiting = pick(s.timers.filter((t) => t.status === "paused" || t.status === "idle"), undefined, step.number);
      if (waiting.kind === "one") return say(L("Starting the {name} timer.", "Sinisimulan ang {name} timer.", { name: waiting.timer.name }), [{ type: "timer_op", id: waiting.timer.id, op: "start" }]);
      if (waiting.kind === "many") return which(waiting.timers, ["start", "sisimulan"]);
      return say(L("This step doesn't need a timer. How long would you like one for?", "Walang timer ang hakbang na ito. Gaano katagal ang gusto mo?"), [], { pending: command });
    }

    case "timer_pause":
    case "timer_resume":
    case "timer_reset": {
      const spec = {
        timer_pause: { pool: (t: CookTimer) => t.status === "running", verb: ["pause", "ipo-pause"] as [string, string], op: "pause" as const, done: L("Your timer has been paused.", "Naka-pause na ang timer.") },
        timer_resume: { pool: (t: CookTimer) => t.status === "paused" || t.status === "idle", verb: ["resume", "itutuloy"] as [string, string], op: "resume" as const, done: L("Your timer is running again.", "Tumatakbo na ulit ang timer.") },
        timer_reset: { pool: () => true, verb: ["reset", "ire-reset"] as [string, string], op: "reset" as const, done: L("Your timer has been reset.", "Na-reset na ang timer.") },
      }[command.type];
      const r = pick(s.timers.filter(spec.pool), command.name, step.number);
      if (r.kind === "none") return noTimer(command.name);
      if (r.kind === "many") return which(r.timers, spec.verb);
      const text = !builtIn(lang) ? (s.timers.length > 1 ? `${r.timer.name}: ${spec.done}` : spec.done) : s.timers.length > 1 ? spec.done.replace(/^Your timer/, `The ${r.timer.name} timer`).replace("ang timer", `ang ${r.timer.name} timer`) : spec.done;
      return say(text, [{ type: "timer_op", id: r.timer.id, op: spec.op }]);
    }
    case "timer_adjust": {
      const active = s.timers.filter((t) => t.status !== "idle" && (command.seconds > 0 || t.status !== "done"));
      const r = pick(active, command.name, step.number);
      if (r.kind === "none") return noTimer(command.name);
      if (r.kind === "many") return which(r.timers, ["change", "babaguhin"]);
      const amount = dur(Math.abs(command.seconds));
      return say(
        command.seconds > 0 ? L("Added {time} to the {name} timer.", "Dinagdagan ng {time} ang {name} timer.", { time: amount, name: r.timer.name }) : L("Took {time} off the {name} timer.", "Binawasan ng {time} ang {name} timer.", { time: amount, name: r.timer.name }),
        [{ type: "timer_adjust", id: r.timer.id, seconds: command.seconds }],
      );
    }
    case "timer_status": {
      const active = s.timers.filter((t) => t.status !== "idle");
      const chosen = command.name ? active.filter((t) => namesOverlap(command.name!, t.name)) : active;
      if (!chosen.length) return command.name ? noTimer(command.name) : say(L("No timers are running.", "Walang tumatakbong timer."));
      if (!builtIn(lang)) return say(chosen.map((c) => t(c.status === "done" ? "{name}: finished." : c.status === "paused" ? "{name}: paused, {time} left." : "{name}: {time} left.", { name: c.name, time: dur(remainingMs(c, s.now) / 1000) })).join(" "));
      const describe = (t: CookTimer) => {
        const left = dur(remainingMs(t, s.now) / 1000);
        if (t.status === "done") return L("is complete", "ay tapos na");
        return t.status === "paused" ? L("is paused with {time} left", "ay naka-pause, {time} pa", { time: left }) : L("has {time} left", "ay may {time} pa", { time: left });
      };
      if (chosen.length === 1 && chosen[0].status === "running")
        return say(L("You have {time} remaining on {name}.", "{time} pa ang natitira sa {name}.", { time: dur(remainingMs(chosen[0], s.now) / 1000), name: chosen[0].name }));
      return say(chosen.map((t) => `${t.name} ${describe(t)}`).join(". ") + ".");
    }
    case "timer_dismiss":
      return say(L("Alarm off.", "Pinatay na ang alarm."), [{ type: "timer_dismiss" }]);

    case "ingredient_amount": {
      const key = ingredientKey(command.name);
      const hits = s.recipe.ingredients.filter((i) => keyMatches(key, i.key) || namesOverlap(command.name, i.name));
      const best = hits.find((i) => i.key === key) ? hits.filter((i) => i.key === key) : hits;
      if (!best.length) return say(L("This recipe doesn't use {name}.", "Walang {name} sa recipe na ito.", { name: command.name }));
      return say(
        best
          .map((i) => {
            const q = scaleQuantity(i.quantity, s.recipe.servings, s.servings);
            return q == null ? L("Add {name} to taste", "{name}, ayon sa panlasa", { name: i.name }) : L("You need {unit} of {name}", "Kailangan mo ng {unit} na {name}", { unit: spokenQuantity(q, i.unit, lang), name: i.name });
          })
          .join(". ") + ".",
      );
    }
    case "temperature": {
      if (step.temperature) return say(L("Use {temperature} for this step.", "{temperature} para sa hakbang na ito.", { temperature: step.temperature }));
      const other = steps.find((x) => x.temperature);
      return say(
        other ? L("This step has no set temperature. Step {number} uses {temperature}.", "Walang nakatakdang temperature dito. Sa step {number}, {temperature}.", { number: other.number, temperature: other.temperature }) : L("This recipe doesn't give a temperature.", "Walang nakasulat na temperature sa recipe na ito."),
      );
    }
    case "servings":
      return say(L("You're making {servings} servings.", "Para sa {servings} na serving ang niluluto mo.", { servings: s.servings }));
    case "pantry_list": {
      const names = s.pantry.filter((p) => p.quantity > 0 && !isExpired(p.expires_on, s.today)).map((p) => p.name);
      if (!names.length) return say(L("Your pantry is empty.", "Walang laman ang pantry mo."));
      const shown = names.slice(0, 8);
      const more = names.length - shown.length;
      return say(more ? L("You have {names}, plus {more} more.", "Meron kang {names}, at {more} pang iba.", { names: list(shown, lang), more }) : L("You have {names}.", "Meron kang {names}.", { names: list(shown, lang) }));
    }
    case "have_enough": {
      const { missing } = s.match;
      if (!missing.length) return say(L("Yes, you have everything for this recipe.", "Oo, kumpleto ang sangkap mo para dito."));
      return say(L("Not quite. You still need {names}.", "Kulang pa. Kailangan mo pa ng {names}.", { names: list(missing.map((x) => x.ingredient.name), lang) }));
    }
    case "speech_pause":
      return say("", [{ type: "speech_pause" }]);
    case "speech_resume":
      return say("", [{ type: "speech_resume" }]);
    case "finish":
      return say(L("Great work, chef!", "Ang galing mo, chef!"), [{ type: "finish" }]);
    case "cook_with":
    case "unknown":
      return say(L("Sorry, I didn't catch that.", "Pasensya, hindi ko nakuha."));
  }
}

/** Combine an answer such as "the chicken one" or "ten minutes" with the question we just asked. */
export function resolvePending(pending: Command | undefined, raw: string, s: CookState, lang: Lang = "en"): Command {
  const direct = parseSpoken(raw, lang);
  if (!pending || !("name" in pending || pending.type.startsWith("timer_"))) return direct;
  const text = normalizeSpeech(raw);
  // A complete new command takes over from the question. A bare duration is an answer.
  const seconds = "seconds" in direct ? direct.seconds : (heardDuration(raw, lang) ?? undefined);
  if (direct.type !== "unknown" && !seconds && direct.type !== "timer_status") return direct;
  if (pending.type === "timer_start" && seconds && !builtIn(lang)) return { ...pending, seconds };
  if (pending.type === "timer_start") {
    const answer = parseCommand(`start a timer for ${text}`);
    if (answer.type === "timer_start" && answer.seconds) return { ...pending, seconds: answer.seconds };
  }
  const named = s.timers.find((t) => namesOverlap(text, t.name));
  return named && pending.type.startsWith("timer_") ? ({ ...pending, name: named.name } as Command) : direct;
}
