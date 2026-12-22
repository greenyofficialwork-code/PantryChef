import { z } from "zod";
import { ALLERGENS, resolveIngredient } from "./catalog";
import { DIFFICULTIES, MEALS, normalizeRecipe, recipeDraftSchema, type RecipeData, type RecipeDraft } from "./recipe";
import { unexplainedAllergens, violatesAllergies } from "./safety";
import { formatQuantity, toUnit } from "./units";

/** Recipes typed in by people: members sharing a dish, and administrators editing the library. */
export const recipeFormSchema = z.object({
  title: z.string().trim().min(2, "Give the recipe a name.").max(160),
  local_title: z.string().trim().max(160).nullable().transform((v) => v || null),
  description: z.string().trim().min(10, "Describe the dish in a sentence.").max(500),
  country_code: z.string().regex(/^[A-Z]{2}$/, "Choose the country this comes from.").nullable(),
  cuisine: z.string().trim().min(1, "Choose a cuisine.").max(60),
  meal_types: z.array(z.enum(MEALS)).min(1, "Choose at least one meal."),
  difficulty: z.enum(DIFFICULTIES),
  prep_minutes: z.number().min(0).max(1440), cook_minutes: z.number().min(0).max(1440), rest_minutes: z.number().min(0).max(4320),
  servings: z.number().int().min(1, "How many does it serve?").max(50),
  ingredients: z.string().max(6000),
  steps: z.array(z.object({ title: z.string().trim().max(120), instruction: z.string().trim().max(1500), safety_note: z.string().trim().max(400).nullable().transform((v) => v || null) })).max(40),
});
export type RecipeForm = z.input<typeof recipeFormSchema>;

const GLYPHS: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 };
/** Reads "1 1/2 cups Coconut milk, warm" or "500g beef | diced". */
export function parseIngredientLine(raw: string): RecipeDraft["ingredients"][number] | null {
  let text = raw.replace(/^\s*[-•*]\s*/, "").trim();
  const optional = /^\?|\(optional\)/i.test(text);
  text = text.replace(/^\?\s*|\s*\(optional\)/gi, "").replace(/^~\s*/, "").trim();
  if (!text) return null;
  let quantity: number | null = null;
  const m = text.match(/^(\d+(?:[.,]\d+)?)?\s*(?:(\d+)\/(\d+)|([¼½¾⅓⅔⅛]))?\s*/);
  if (m && m[0].trim()) {
    // "1/2" also starts with a digit, so read it as a fraction before anything else.
    const f = text.match(/^(\d+)\/(\d+)\s*/);
    quantity = f ? +f[1] / +f[2] : Number((m[1] ?? "0").replace(",", ".")) + (m[2] ? +m[2] / +m[3] : m[4] ? GLYPHS[m[4]] : 0);
    text = text.slice((f ?? m)[0].length);
  }
  let unit: ReturnType<typeof toUnit> = null;
  const word = text.match(/^([\p{L}.]+)\s+(?:of\s+)?/u);
  if (quantity !== null && word) {
    unit = toUnit(word[1].replace(/\.$/, ""));
    if (unit) text = text.slice(word[0].length);
  }
  const [name, ...prep] = text.split(/\s*[|,]\s*/);
  if (!name) return null;
  return { name: name[0].toUpperCase() + name.slice(1), quantity: quantity && Number.isFinite(quantity) ? Math.round(quantity * 1000) / 1000 : null, unit: quantity ? (unit ?? "pcs") : null, preparation: prep.join(", ") || null, optional };
}
export const ingredientLines = (r: RecipeData) =>
  r.ingredients.map((i) => `${i.optional ? "?" : ""}${i.quantity == null ? "" : `${i.quantity} ${i.unit ?? "pcs"} `}${i.name}${i.preparation ? ` | ${i.preparation}` : ""}`).join("\n");

/** `base` is the recipe being edited: timer names, cues and nutrition the form doesn't show are kept from it. */
export function recipeFromForm(form: z.output<typeof recipeFormSchema>, base?: RecipeData): RecipeData | null {
  const lines = form.ingredients.split("\n").map(parseIngredientLine).filter((i) => i !== null);
  const names = lines.map((l) => l.name);
  return normalizeRecipe({
    ...form, ingredients: lines, tags: base?.tags ?? [], origin: base?.origin ?? "original", substitutions: base?.substitutions ?? [],
    nutrition: base?.nutrition ?? { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0 },
    steps: form.steps.filter((s) => s.instruction).map((s) => {
      const old = base?.steps.find((o) => o.instruction === s.instruction) ?? base?.steps.find((o) => o.title === s.title);
      const text = ` ${s.instruction.toLowerCase()} `;
      return {
        ...s, title: s.title || s.instruction.split(/\s+/).slice(0, 4).join(" ").replace(/[.,;:]$/, ""), estimated_seconds: old?.estimated_seconds ?? 120, timer_required: false, timer_seconds: null,
        timer_label: old?.timer_label ?? null, temperature: old?.temperature ?? null, doneness_cue: old?.doneness_cue ?? null, ingredient_names: old?.instruction === s.instruction ? old.ingredient_names.filter((n) => names.includes(n)) : names.filter((n) => text.includes(n.toLowerCase())),
      };
    }),
  });
}
export const formFromRecipe = (r: RecipeData): RecipeForm => ({
  title: r.title, local_title: r.local_title ?? null, description: r.description, country_code: r.country_code ?? null, cuisine: r.cuisine, meal_types: r.meal_types, difficulty: r.difficulty,
  prep_minutes: r.prep_minutes, cook_minutes: r.cook_minutes, rest_minutes: r.rest_minutes, servings: r.servings, ingredients: ingredientLines(r), steps: r.steps.map(({ title, instruction, safety_note }) => ({ title, instruction, safety_note })),
});

/** What a member sent, checked again: anyone can write to their own submissions without going through the form. */
export function readSubmission(data: unknown): RecipeData | null {
  const r = recipeDraftSchema.safeParse(data);
  return r.success ? normalizeRecipe(r.data) : null;
}

/** Allergens the steps mention but the ingredient list doesn't. A recipe like that could hurt someone. */
export function unlistedAllergens(r: RecipeData): string[] {
  const names = r.ingredients.map((i) => i.name);
  const hidden = Object.keys(ALLERGENS).filter((a) => !violatesAllergies(names, [a]).length);
  return unexplainedAllergens(r.steps.flatMap((s) => [s.title, s.instruction]), names, hidden);
}
/** Things a reviewer should look at before publishing. */
export function reviewNotes(r: RecipeData): string[] {
  const notes: string[] = [];
  const unknown = r.ingredients.filter((i) => !resolveIngredient(i.name)).map((i) => i.name);
  const allergens = unlistedAllergens(r);
  if (allergens.length) notes.push(`The steps mention something not in the ingredient list (${allergens.map((a) => ALLERGENS[a as keyof typeof ALLERGENS] ?? a).join(", ")}).`);
  if (unknown.length) notes.push(`Allergens can't be checked for ingredients the app doesn't know: ${unknown.join(", ")}. Add them under Ingredients.`);
  const raw = r.ingredients.filter((i) => ["meat", "seafood", "eggs"].includes(resolveIngredient(i.name)?.category ?? ""));
  if (raw.length && !r.steps.some((s) => s.safety_note)) notes.push(`Contains ${raw.map((i) => i.name.toLowerCase()).join(", ")} but no step has a food safety note.`);
  const timed = r.steps.reduce((n, s) => n + (s.timer_seconds ?? 0), 0) / 60;
  if (timed > r.total_minutes + 5) notes.push(`Timers add up to ${Math.round(timed)} minutes, longer than the stated ${r.total_minutes}.`);
  if (r.ingredients.some((i) => i.quantity == null && !i.optional)) notes.push(`No amount given for: ${r.ingredients.filter((i) => i.quantity == null && !i.optional).map((i) => i.name).join(", ")}.`);
  return notes;
}
/** The quantity as shown in reviews. */
export const lineText = (i: RecipeData["ingredients"][number]) => `${formatQuantity(i.quantity, i.unit)} ${i.name}${i.preparation ? `, ${i.preparation}` : ""}${i.optional ? " (optional)" : ""}`;
