import { makeT, type T } from "../i18n/translate";
import { getCatalogItem, ingredientKey, keyMatches } from "./catalog";
import { isExpired, isExpiringSoon } from "./expiry";
import type { RecipeData, RecipeIngredient } from "./recipe";
import { conflicts } from "./safety";
import { convert, scaleQuantity, toUnit, type Unit } from "./units";

export interface PantryLike {
  id: string;
  name: string;
  item_key: string;
  quantity: number;
  unit: string;
  expires_on: string | null;
}

/**
 * available  – enough of it (or the recipe only needs it "to taste")
 * unverified – you have it, but the units can't be compared, so the amount needs a glance
 * low        – you have some, but not enough
 * missing    – not in the pantry, or only an expired one
 */
export type Availability = "available" | "unverified" | "low" | "missing";

export interface IngredientMatch {
  ingredient: RecipeIngredient;
  quantity: number | null;
  status: Availability;
  pantryItem: PantryLike | null;
  /** How much still needs buying, in the recipe's unit. */
  shortBy: number | null;
  expiredOnly: boolean;
  expiringSoon: boolean;
}

export interface RecipeMatch {
  items: IngredientMatch[];
  percent: number;
  requiredCount: number;
  availableCount: number;
  missing: IngredientMatch[];
  usesExpiring: string[];
}

export function matchRecipe(recipe: RecipeData, pantry: PantryLike[], today: string, servings = recipe.servings): RecipeMatch {
  const items = recipe.ingredients.map((ingredient): IngredientMatch => {
    const quantity = scaleQuantity(ingredient.quantity, recipe.servings, servings);
    const base = { ingredient, quantity, shortBy: null, expiredOnly: false, expiringSoon: false };
    if (ingredient.key === "water") return { ...base, status: "available", pantryItem: null };

    const candidates = pantry.filter((p) => p.quantity > 0 && keyMatches(ingredient.key, p.item_key));
    const usable = candidates.filter((p) => !isExpired(p.expires_on, today));
    if (!usable.length) return { ...base, status: "missing", pantryItem: null, shortBy: quantity, expiredOnly: candidates.length > 0 };

    // Exact ingredient first, then whichever needs using soonest.
    usable.sort(
      (a, b) =>
        Number(b.item_key === ingredient.key) - Number(a.item_key === ingredient.key) ||
        (a.expires_on ?? "9999").localeCompare(b.expires_on ?? "9999"),
    );
    const pantryItem = usable[0];
    const expiringSoon = usable.some((p) => isExpiringSoon(p.expires_on, today));
    const need = toUnit(ingredient.unit) ?? "pcs";
    if (quantity == null) return { ...base, status: "available", pantryItem, expiringSoon };

    let total = 0;
    for (const p of usable) {
      const have = convert(p.quantity, (toUnit(p.unit) ?? "pcs") as Unit, need, p.item_key) ?? convert(p.quantity, (toUnit(p.unit) ?? "pcs") as Unit, need, ingredient.key);
      if (have == null) return { ...base, status: "unverified", pantryItem, expiringSoon };
      total += have;
    }
    // A 5% tolerance: nobody goes shopping over 10 g of cabbage.
    if (total >= quantity * 0.95) return { ...base, status: "available", pantryItem, expiringSoon };
    return { ...base, status: "low", pantryItem, shortBy: Math.round((quantity - total) * 100) / 100, expiringSoon };
  });

  const required = items.filter((i) => !i.ingredient.optional && i.ingredient.key !== "water");
  const have = required.filter((i) => i.status === "available" || i.status === "unverified");
  return {
    items,
    requiredCount: required.length,
    availableCount: have.length,
    // Floor, so 100% always means every required ingredient is really there.
    percent: required.length ? Math.floor((have.length / required.length) * 100) : 100,
    missing: required.filter((i) => i.status === "missing" || i.status === "low"),
    usesExpiring: [...new Set(items.filter((i) => i.expiringSoon && i.pantryItem).map((i) => i.pantryItem!.name))],
  };
}

export const matchLabel = (percent: number, t: T = makeT({})) =>
  t(percent === 100 ? "All ingredients available" : percent >= 85 ? "Almost all ingredients available" : percent >= 50 ? "Some ingredients missing" : "Needs a shopping trip");

export interface RankPrefs {
  cuisines: string[];
  skill_level: string;
  country?: string | null;
}
export interface Rankable {
  data: RecipeData;
  match: RecipeMatch;
}

/** The product's ranking order, compared criterion by criterion. */
export function rankKey({ data, match }: Rankable, prefs: RankPrefs): number[] {
  const preference =
    (prefs.cuisines.includes(data.cuisine) ? 2 : 0) + (prefs.country && data.country_code === prefs.country ? 1 : 0) + (prefs.skill_level === "beginner" ? (data.difficulty === "easy" ? 1 : 0) : 1);
  return [
    match.missing.length === 0 ? 1 : 0, // 1. nothing to buy
    match.availableCount, // 2. uses most of what you have
    match.missing.length <= 2 ? 1 : 0, // 3. only one or two things to buy
    match.usesExpiring.length, // 4. rescues food about to expire
    preference, // 5. suits you
    match.percent,
  ];
}

export function rankRecipes<T extends Rankable>(recipes: T[], prefs: RankPrefs): T[] {
  return recipes
    .map((r) => [rankKey(r, prefs), r] as const)
    .sort(([a], [b]) => {
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i] - a[i];
      return 0;
    })
    .map(([, r]) => r);
}

/** Substitutions worth showing: safe for this user, flagged when the substitute is already in the pantry. */
export function usableSubstitutions(recipe: RecipeData, pantry: PantryLike[], today: string, prefs: { allergies: string[]; dietary: string[] }) {
  return recipe.substitutions
    .filter((s) => !s.substitute || !conflicts([s.substitute], prefs).length)
    .map((s) => {
      const key = s.substitute ? ingredientKey(s.substitute) : null;
      return {
        ...s,
        key: ingredientKey(s.ingredient),
        inPantry: !!key && pantry.some((p) => p.quantity > 0 && !isExpired(p.expires_on, today) && keyMatches(key, p.item_key)),
      };
    });
}

/** What cooking this would leave in the pantry. Only includes amounts that can be computed. */
export function pantryUsage(match: RecipeMatch) {
  return match.items.flatMap((i) => {
    const p = i.pantryItem;
    if (!p) return [];
    const from = toUnit(i.ingredient.unit) ?? "pcs";
    const used = i.quantity == null ? null : (convert(i.quantity, from, (toUnit(p.unit) ?? "pcs") as Unit, p.item_key) ?? null);
    return [{ id: p.id, name: p.name, unit: p.unit, before: p.quantity, after: used == null ? null : Math.max(0, Math.round((p.quantity - used) * 100) / 100) }];
  });
}

export const defaultShelfDays = (name: string) => getCatalogItem(ingredientKey(name))?.shelfDays ?? null;
