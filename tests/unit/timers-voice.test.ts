import { describe, expect, it } from "vitest";
import { COOKBOOK } from "@/lib/domain/cookbook";
import { matchRecipe } from "@/lib/domain/matching";
import { adjust, applyOp, createTimer, parseStored, remainingMs, settle, type CookTimer } from "@/lib/timers/engine";
import { EXAMPLES, parseCommand, soundsFilipino } from "@/lib/voice/commands";
import { execute, resolvePending, spokenQuantity, type CookState } from "@/lib/voice/execute";

const T0 = 1_800_000_000_000;
const timer = (name: string, seconds: number, extra: Partial<CookTimer> = {}) => ({ ...createTimer({ name, seconds }, name), ...extra });

describe("timer engine", () => {
  it("measures elapsed time from the clock, not ticks", () => {
    const t = applyOp(timer("Rice", 1200), "start", T0);
    expect(remainingMs(t, T0 + 600_000)).toBe(600_000);
    expect(settle(t, T0 + 1_199_999).status).toBe("running");
    expect(settle(t, T0 + 5_000_000).status).toBe("done");
  });
  it("pauses, resumes and resets", () => {
    let t = applyOp(timer("Rice", 600), "start", T0);
    t = applyOp(t, "pause", T0 + 100_000);
    expect(remainingMs(t, T0 + 9_000_000)).toBe(500_000);
    t = applyOp(t, "resume", T0 + 9_000_000);
    expect(remainingMs(t, T0 + 9_100_000)).toBe(400_000);
    t = applyOp(adjust(t, 60, T0 + 9_100_000), "reset", T0);
    expect(t).toMatchObject({ status: "idle", remaining: 600_000 });
  });
  it("adds and removes time without going below a second", () => {
    const t = applyOp(timer("Egg", 60), "start", T0);
    expect(remainingMs(adjust(t, 300, T0), T0)).toBe(360_000);
    expect(remainingMs(adjust(t, -600, T0), T0)).toBe(1000);
    expect(adjust(settle(t, T0 + 61_000), 120, T0 + 61_000)).toMatchObject({ status: "running", endsAt: T0 + 181_000 });
  });
  it("runs independently", () => {
    const a = applyOp(timer("Chicken", 900), "start", T0);
    const b = applyOp(timer("Rice", 1200), "start", T0 + 5000);
    const paused = applyOp(a, "pause", T0 + 10_000);
    expect(remainingMs(paused, T0 + 60_000)).toBe(890_000);
    expect(remainingMs(b, T0 + 60_000)).toBe(1_145_000);
  });
  it("survives a reload and rejects junk", () => {
    const t = applyOp(timer("Rice", 1200), "start", T0);
    const [back] = parseStored(JSON.stringify([t, { id: 1 }, null]), T0 + 1000);
    expect(remainingMs(back, T0 + 60_000)).toBe(1_140_000);
    expect(parseStored("{oops", T0)).toEqual([]);
  });
});

describe("voice parsing", () => {
  it.each([
    ["Next step.", { type: "next" }], ["PantryChef, next step na.", { type: "next" }], ["Susunod na", { type: "next" }], ["Previous step", { type: "previous" }], ["Balik ka sa nakaraan", { type: "previous" }], ["go back", { type: "previous" }],
    ["Repeat the instructions.", { type: "repeat" }], ["Read the current step.", { type: "repeat" }], ["Ulitin mo yung instructions.", { type: "repeat" }],
    ["Go to step four.", { type: "goto", step: 4 }], ["punta sa step apat", { type: "goto", step: 4 }], ["step 2", { type: "goto", step: 2 }],
    ["Start the timer.", { type: "timer_start" }], ["Start mo na yung timer.", { type: "timer_start" }], ["Simulan mo na ang timer", { type: "timer_start" }],
    ["Start the 15-minute timer.", { type: "timer_start", seconds: 900 }], ["Start the fifteen minute timer", { type: "timer_start", seconds: 900 }], ["set a timer for twenty five minutes", { type: "timer_start", seconds: 1500 }], ["Start the rice timer.", { type: "timer_start", name: "rice" }], ["mag timer ka ng sampung minuto", { type: "timer_start", seconds: 600 }],
    ["Pause the timer.", { type: "timer_pause" }], ["Pause muna yung timer.", { type: "timer_pause" }], ["Pause the chicken timer.", { type: "timer_pause", name: "chicken" }], ["Pause mo yung timer ng manok", { type: "timer_pause", name: "manok" }],
    ["Resume the timer.", { type: "timer_resume" }], ["Ituloy mo na yung timer", { type: "timer_resume" }], ["Reset the timer.", { type: "timer_reset" }], ["i-reset mo yung timer", { type: "timer_reset" }],
    ["Add five more minutes.", { type: "timer_adjust", seconds: 300 }], ["Dagdagan mo ng limang minuto", { type: "timer_adjust", seconds: 300 }], ["add 2 minutes to the rice timer", { type: "timer_adjust", seconds: 120, name: "rice" }], ["remove one minute", { type: "timer_adjust", seconds: -60 }],
    ["How much time is left?", { type: "timer_status" }], ["Ilang minutes pa?", { type: "timer_status" }], ["Gaano katagal pa?", { type: "timer_status" }], ["how many minutes left on the chicken", { type: "timer_status", name: "chicken" }],
    ["How much garlic do I need?", { type: "ingredient_amount", name: "garlic" }], ["Gaano karaming bawang ang kailangan?", { type: "ingredient_amount", name: "bawang" }], ["how many cloves of garlic", { type: "ingredient_amount", name: "garlic" }],
    ["What temperature should I use?", { type: "temperature" }], ["How many servings does this make?", { type: "servings" }], ["What should I do after this step?", { type: "what_next" }], ["Ano ang susunod?", { type: "what_next" }],
    ["What ingredients do I still have?", { type: "pantry_list" }], ["Ano pang meron ako?", { type: "pantry_list" }], ["What can I cook with potatoes?", { type: "cook_with", name: "potatoes" }], ["Anong pwedeng lutuin sa patatas?", { type: "cook_with", name: "patatas" }], ["Do I have enough ingredients for this recipe?", { type: "have_enough" }],
  ])("%s", (raw, expected) => expect(parseCommand(raw)).toEqual(expected));

  it.each(["Can I replace butter with oil?", "What if my adobo is too salty?", "Don't start the timer", "Huwag mo munang simulan yung timer", "How do I know when the chicken is fully cooked?", "Should I pause the timer when I open the lid?", "Can I cook this without an oven?", "Should I cover the pan?", "What is the safe internal temperature of chicken?", "tell me a story about my lola"])(
    "leaves “%s” to the AI rather than acting on it", (raw) => expect(parseCommand(raw).type).toBe("unknown"),
  );
  it("tells Filipino from English", () => {
    expect(soundsFilipino("Start mo na yung timer.")).toBe(true);
    expect(soundsFilipino("Start the 15-minute timer.")).toBe(false);
  });
});

describe("voice execution", () => {
  const recipe = COOKBOOK.find((c) => c.slug === "chicken-adobo")!.data;
  const state = (patch: Partial<CookState> = {}): CookState => ({ recipe, recipeId: "r1", servings: 4, stepIndex: 3, timers: [], pantry: [], match: matchRecipe(recipe, [], "2026-12-22"), today: "2026-12-22", now: T0, ...patch });
  const running = (name: string, step: number | null, sec = 900) => applyOp({ ...timer(name, sec), recipeId: "r1", step }, "start", T0);
  const run = (raw: string, s: CookState) => execute(parseCommand(raw), s, "en");

  it("moves between steps and respects the ends", () => {
    expect(run("next step", state())).toMatchObject({ effects: [{ type: "goto", index: 4 }], readStep: true });
    expect(run("next step", state({ stepIndex: 5 })).effects).toEqual([]);
    expect(run("previous step", state({ stepIndex: 0 })).effects).toEqual([]);
    expect(run("go to step forty", state()).effects).toEqual([]);
  });
  it("starts the timer for the current step, once", () => {
    const o = run("start the timer", state());
    expect(o.effects).toEqual([{ type: "timer_new", name: "Chicken", seconds: 1500, step: 4 }]);
    expect(o.reply).toBe("Your 25-minute timer has started.");
    expect(run("start the timer", state({ timers: [running("Chicken", 4)] })).effects).toEqual([]);
  });
  it("starts a custom timer, or asks how long", () => {
    expect(run("start a 7 minute rice timer", state()).effects).toEqual([{ type: "timer_new", name: "Rice", seconds: 420, step: null }]);
    const asked = run("start the rice timer", state());
    expect(asked.effects).toEqual([]);
    expect(resolvePending(asked.pending, "twenty minutes", state())).toEqual({ type: "timer_start", name: "rice", seconds: 1200 });
  });
  it("asks which timer instead of guessing", () => {
    const s = state({ timers: [running("Chicken", 4), running("Rice", null, 1200)] });
    const o = run("pause the timer", s);
    expect(o.effects).toEqual([]);
    expect(o.reply).toContain("Chicken or Rice");
    expect(execute(resolvePending(o.pending, "the rice one", s), s, "en").effects).toEqual([{ type: "timer_op", id: "Rice", op: "pause" }]);
    expect(resolvePending(o.pending, "next step", s)).toEqual({ type: "next" });
    expect(run("pause the chicken timer", s).effects).toEqual([{ type: "timer_op", id: "Chicken", op: "pause" }]);
    expect(run("Pause mo yung timer ng manok", s).effects).toEqual([{ type: "timer_op", id: "Chicken", op: "pause" }]);
  });
  it("adjusts and reports time left", () => {
    const s = state({ timers: [running("Chicken", 4)], now: T0 + 600_000 });
    expect(run("add five more minutes", s).effects).toEqual([{ type: "timer_adjust", id: "Chicken", seconds: 300 }]);
    expect(run("how much time is left", s).reply).toBe("You have 5 minutes remaining on Chicken.");
    expect(execute(parseCommand("Ilang minutes pa?"), s, "fil").reply).toBe("5 minuto pa ang natitira sa Chicken.");
  });
  it("answers from the recipe, scaled to the servings", () => {
    expect(run("how much soy sauce do I need", state({ servings: 8 })).reply).toBe("You need 12 tablespoons of Soy sauce.");
    expect(run("how much cheese do I need", state()).reply).toContain("doesn't use cheese");
    expect(run("do I have enough ingredients", state()).reply).toContain("Vinegar");
    expect(spokenQuantity(1, "tbsp")).toBe("1 tablespoon");
  });
});

it.each(EXAMPLES)("the tutorial's “$en” and “$fil” both work", ({ en, fil, type }) => {
  expect(parseCommand(en).type).toBe(type);
  expect(parseCommand(fil).type).toBe(type);
});
