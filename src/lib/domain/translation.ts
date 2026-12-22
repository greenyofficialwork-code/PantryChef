import { z } from "zod";
import { ingredientKey, localName } from "./catalog";
import type { RecipeData } from "./recipe";

/** Only the words of a recipe. Amounts, timers and allergen checks always come from the original. */
export const translationSchema = z.object({
  title: z.string(),
  description: z.string(),
  ingredients: z.array(z.object({ name: z.string(), preparation: z.string().nullable() })),
  steps: z.array(z.object({ title: z.string(), instruction: z.string(), timer_label: z.string().nullable(), doneness_cue: z.string().nullable(), safety_note: z.string().nullable() })),
  substitutions: z.array(z.object({ substitute: z.string().nullable(), ratio: z.string().nullable(), effect: z.string() })),
});
export type RecipeTranslation = z.infer<typeof translationSchema>;

export const translatable = (r: RecipeData): RecipeTranslation => ({
  title: r.title, description: r.description,
  ingredients: r.ingredients.map((i) => ({ name: i.name, preparation: i.preparation })),
  steps: r.steps.map(({ title, instruction, timer_label, doneness_cue, safety_note }) => ({ title, instruction, timer_label, doneness_cue, safety_note })),
  substitutions: r.substitutions.map(({ substitute, ratio, effect }) => ({ substitute, ratio, effect })),
});

/** Digits of any script as 0-9, so ٢٠ and २० both compare equal to 20. */
export const plainDigits = (s: string) => s.replace(/\p{Nd}/gu, (d) => { let zero = d.codePointAt(0)!; while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1)) && d.codePointAt(0)! - zero < 9) zero--; return String(d.codePointAt(0)! - zero); });
const numbers = (s: string | null) => (plainDigits(s ?? "").match(/\d+/g) ?? []).sort().join(",");

/**
 * Accepts a translation only where it lines up with the original. A step whose numbers changed (18 minutes became
 * 80, a temperature went missing) keeps its original wording instead. Returns null if the shape is wrong.
 */
export function checkTranslation(original: RecipeData, tr: RecipeTranslation): RecipeTranslation | null {
  if (tr.steps.length !== original.steps.length || tr.ingredients.length !== original.ingredients.length || tr.substitutions.length !== original.substitutions.length || !tr.title.trim()) return null;
  const own = translatable(original);
  return {
    ...tr,
    title: tr.title.slice(0, 160),
    ingredients: tr.ingredients.map((i, n) => (i.name.trim() ? i : own.ingredients[n])),
    steps: tr.steps.map((s, n) => {
      const o = own.steps[n];
      const same = s.instruction.trim() && numbers(s.instruction) === numbers(o.instruction) && numbers(s.safety_note) === numbers(o.safety_note) && numbers(s.doneness_cue) === numbers(o.doneness_cue) && !!s.safety_note === !!o.safety_note;
      return same ? s : o;
    }),
    substitutions: tr.substitutions.map((s, n) => (!!s.substitute === !!own.substitutions[n].substitute ? s : own.substitutions[n])),
  };
}

/** A recipe to show or read aloud. Ingredient keys stay the same, so pantry matching still works. */
export function localizeRecipe(r: RecipeData, tr: RecipeTranslation | null | undefined, lang: string): RecipeData {
  const ingredients = r.ingredients.map((i, n) => ({ ...i, name: tr?.ingredients[n]?.name ?? localName(i.name, lang), preparation: tr ? (tr.ingredients[n]?.preparation ?? null) : i.preparation }));
  if (!tr || tr.steps.length !== r.steps.length) return { ...r, ingredients };
  return {
    ...r, title: tr.title, description: tr.description, ingredients,
    steps: r.steps.map((s, n) => ({ ...s, ...tr.steps[n] })),
    substitutions: r.substitutions.map((s, n) => ({ ...s, ...tr.substitutions[n], ingredient: ingredients.find((i) => i.key === ingredientKey(s.ingredient))?.name ?? s.ingredient })),
  };
}
/** The name to put on a list: the reader's word when the app still recognises it, otherwise the original. */
export const listName = (shown: string, key: string, original: string) => (ingredientKey(shown) === key ? shown : original);
