import { z } from "zod";
import { ingredientKey } from "./catalog";
import { parseDuration } from "./duration";
import { UNIT_KEYS } from "./units";
import { violatesDiet } from "./safety";

export const MEALS = ["breakfast", "lunch", "dinner", "snack", "dessert"] as const;
export const TAGS = ["healthy", "budget", "quick", "beginner", "high_protein", "vegetarian"] as const;
export const ORIGINS = ["traditional", "regional", "adaptation", "fusion", "original"] as const;
export const TECHNIQUES = ["boil", "simmer", "stir_fry", "fry", "bake", "roast", "steam", "grill", "braise", "no_cook"] as const;
export type Technique = (typeof TECHNIQUES)[number];
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Meal = (typeof MEALS)[number];
export type Tag = (typeof TAGS)[number];

export const MEAL_LABELS: Record<Meal, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snacks", dessert: "Desserts" };
export const LEVELS = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;
export const TECHNIQUE_LABELS: Record<Technique, string> = { boil: "Boiling", simmer: "Simmering", stir_fry: "Stir-frying", fry: "Frying", bake: "Baking", roast: "Roasting", steam: "Steaming", grill: "Grilling", braise: "Braising", no_cook: "No cooking" };
export const TAG_LABELS: Record<Tag, string> = {
  healthy: "Healthy", budget: "Budget-friendly", quick: "Quick", beginner: "Beginner-friendly", high_protein: "High-protein", vegetarian: "Vegetarian",
};

/**
 * What the AI must return. Every field is required and "optional" ones are nullable, which is what
 * OpenAI strict structured outputs need.
 */
export const recipeDraftSchema = z.object({
  title: z.string(),
  description: z.string(),
  local_title: z.string().nullable().describe("The dish's own name in its original language and script, or null if it has none"),
  country_code: z.string().nullable().describe("ISO 3166 two-letter code of the country the dish comes from; null when unsure, shared by many countries, or invented"),
  origin: z.enum(ORIGINS).describe("traditional: a documented dish made the usual way. regional: a known local variation. adaptation: changed to suit the pantry, diet or time. fusion: combines cuisines. original: a new idea. When unsure, use adaptation."),
  cuisine: z.string().describe("Cuisine name in English, such as 'Thai' or 'Mexican', or 'International'"),
  meal_types: z.array(z.enum(MEALS)),
  tags: z.array(z.enum(TAGS)),
  difficulty: z.enum(DIFFICULTIES),
  prep_minutes: z.number(),
  cook_minutes: z.number(),
  rest_minutes: z.number().describe("Passive time such as marinating or resting; 0 if none"),
  servings: z.number(),
  ingredients: z.array(
    z.object({
      name: z.string().describe("Plain English ingredient name without quantity or preparation"),
      quantity: z.number().nullable().describe("null only for 'to taste'"),
      unit: z.enum(UNIT_KEYS).nullable(),
      preparation: z.string().nullable(),
      optional: z.boolean(),
    }),
  ),
  substitutions: z.array(
    z.object({
      ingredient: z.string().describe("Must be the name of an ingredient above"),
      substitute: z.string().nullable().describe("null when there is no suitable substitute"),
      ratio: z.string().nullable(),
      effect: z.string().describe("How taste, texture or method changes, or why nothing works"),
    }),
  ),
  steps: z.array(
    z.object({
      title: z.string(),
      instruction: z.string(),
      estimated_seconds: z.number(),
      timer_required: z.boolean(),
      timer_seconds: z.number().nullable(),
      timer_label: z.string().nullable().describe("Short name such as 'Chicken' or 'Rice'"),
      temperature: z.string().nullable(),
      ingredient_names: z.array(z.string()),
      safety_note: z.string().nullable(),
      doneness_cue: z.string().nullable(),
    }),
  ),
  nutrition: z.object({
    calories: z.number(),
    protein_g: z.number(),
    carbs_g: z.number(),
    fat_g: z.number(),
    fiber_g: z.number(),
    sugar_g: z.number(),
  }),
});
export type RecipeDraft = z.infer<typeof recipeDraftSchema>;

export type RecipeIngredient = RecipeDraft["ingredients"][number] & { key: string };
export type RecipeStep = RecipeDraft["steps"][number] & { number: number };
export interface RecipeData extends Omit<RecipeDraft, "ingredients" | "steps" | "local_title" | "country_code" | "origin"> {
  // Missing on recipes saved before PantryChef went worldwide.
  local_title?: string | null;
  country_code?: string | null;
  origin?: RecipeDraft["origin"];
  /** Language the text is written in; English when missing. */
  lang?: string;
  total_minutes: number;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
const MAX_TIMER = 24 * 3600;

/**
 * Turns a schema-valid draft into a recipe we trust: numbers are bounded, steps renumbered, timers
 * reconciled with the text, and tags that can be computed are computed. Returns null when unusable.
 */
export function normalizeRecipe(draft: RecipeDraft): RecipeData | null {
  const title = draft.title.trim().slice(0, 160);
  const seen = new Set<string>();
  const ingredients = draft.ingredients
    .filter((i) => i.name.trim())
    .map((i) => ({
      ...i,
      name: i.name.trim().slice(0, 80),
      key: ingredientKey(i.name),
      quantity: i.quantity != null && i.quantity > 0 ? Math.min(i.quantity, 100_000) : null,
    }))
    // The same ingredient twice (say, garlic for the marinade and the sauce) becomes one line when units agree.
    .reduce<RecipeIngredient[]>((all, i) => {
      const id = `${i.key}|${i.unit}`;
      if (!seen.has(id)) {
        seen.add(id);
        all.push(i);
      } else {
        const first = all.find((x) => x.key === i.key && x.unit === i.unit)!;
        if (first.quantity != null && i.quantity != null) first.quantity += i.quantity;
        first.optional = first.optional && i.optional;
      }
      return all;
    }, []);

  const steps = draft.steps
    .filter((s) => s.instruction.trim())
    .map((s, idx) => {
      const written = parseDuration(s.instruction);
      const declared = s.timer_seconds && s.timer_seconds > 0 ? s.timer_seconds : null;
      // The spoken/written time and the button must agree, so a time in the text wins over a conflicting field.
      const seconds = written ?? (s.timer_required ? declared : null);
      const timer = seconds ? clamp(Math.round(seconds), 5, MAX_TIMER) : null;
      return {
        ...s,
        number: idx + 1,
        title: s.title.trim() || `Step ${idx + 1}`,
        instruction: s.instruction.trim(),
        estimated_seconds: clamp(Math.round(s.estimated_seconds), 0, MAX_TIMER),
        timer_required: timer !== null,
        timer_seconds: timer,
        timer_label: timer ? s.timer_label?.trim() || s.title.trim() || `Step ${idx + 1}` : null,
      };
    });

  if (!title || ingredients.filter((i) => !i.optional).length < 2 || steps.length < 2) return null;

  const prep = clamp(Math.round(draft.prep_minutes), 0, 1440);
  const cook = clamp(Math.round(draft.cook_minutes), 0, 1440);
  const rest = clamp(Math.round(draft.rest_minutes), 0, 4320);
  const total = prep + cook + rest;
  const n = draft.nutrition;
  const nutrition = Object.fromEntries(Object.entries(n).map(([k, v]) => [k, Math.round(clamp(v, 0, 5000))])) as RecipeDraft["nutrition"];

  const tags = new Set<Tag>(draft.tags.filter((t) => t === "healthy" || t === "budget"));
  if (total > 0 && total <= 30) tags.add("quick");
  if (draft.difficulty === "easy") tags.add("beginner");
  if (nutrition.protein_g >= 25) tags.add("high_protein");
  if (!violatesDiet(ingredients.map((i) => i.name), ["vegetarian"]).length) tags.add("vegetarian");

  const names = new Set(ingredients.map((i) => i.key));
  return {
    ...draft,
    title,
    description: draft.description.trim(),
    cuisine: draft.cuisine.trim().slice(0, 60) || "International",
    local_title: draft.local_title?.trim().slice(0, 160) || null,
    country_code: /^[A-Z]{2}$/.test(draft.country_code ?? "") ? draft.country_code : null,
    prep_minutes: prep,
    cook_minutes: cook,
    rest_minutes: rest,
    total_minutes: total,
    servings: clamp(Math.round(draft.servings), 1, 50),
    ingredients,
    steps,
    nutrition,
    tags: [...tags],
    meal_types: [...new Set(draft.meal_types)],
    substitutions: draft.substitutions.filter((s) => names.has(ingredientKey(s.ingredient))),
  };
}
