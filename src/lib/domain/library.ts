import { ingredientKey, keyMatches, slug } from "./catalog";
import type { RecipeData } from "./recipe";
import { DIETS, type Diet, violatesDiet } from "./safety";

/** What a recipe claims to be. Shown wherever a library recipe appears. */
export const KINDS = {
  traditional: { label: "Verified traditional", hint: "A reviewer checked this recipe against the sources listed below." },
  regional: { label: "Verified regional", hint: "A documented local variation, checked by a reviewer against the sources listed below." },
  home_version: { label: "Home version", hint: "PantryChef's own simplified version of a dish from this cuisine. Its origin notes haven't been verified by a reviewer." },
  open_source: { label: "From an open source", hint: "Taken from licensed or public-domain material, credited below. Not verified as traditional." },
  adaptation: { label: "Modern adaptation", hint: "Changed from the usual way of making this dish." },
  community: { label: "Community recipe", hint: "Sent in by a member and approved by a moderator. Not verified as traditional." },
  ai: { label: "AI-generated", hint: "Written by AI. It may differ from how the dish is really made where it comes from." },
} as const;
export type Kind = keyof typeof KINDS;
export const KIND_KEYS = Object.keys(KINDS) as [Kind, ...Kind[]];

/** Text the library search looks through: names with and without accents. */
export const searchText = (r: RecipeData) =>
  [...new Set([r.title, r.local_title ?? "", r.cuisine].flatMap((t) => [t.toLowerCase(), slug(t)]))].filter(Boolean).join(" | ").slice(0, 1000);

/** Columns worked out from the recipe itself, so filters and search always agree with its contents. */
export const libraryColumns = (r: RecipeData) => ({
  title: r.title, local_title: r.local_title ?? null, search_text: searchText(r), meals: r.meal_types, level: r.difficulty,
  diets: (Object.keys(DIETS) as Diet[]).filter((d) => !violatesDiet(r.ingredients.map((i) => i.name), [d]).length),
});

export const slugify = (title: string) => (title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "recipe");

/** Likely duplicates: the same name, or nearly the same main ingredients from the same country. */
export function findDuplicates<T extends { slug: string; data: RecipeData; country_code: string | null }>(recipe: { data: RecipeData; country_code: string | null; slug?: string }, all: T[]): T[] {
  const main = (r: RecipeData) => new Set(r.ingredients.filter((i) => !i.optional && !["water", "salt", "cooking oil", "olive oil", "black pepper"].includes(i.key)).map((i) => i.key));
  const names = (r: RecipeData) => [r.title, r.local_title ?? ""].map(slug).filter(Boolean);
  const a = main(recipe.data);
  return all.filter((o) => {
    if (o.slug === recipe.slug) return false;
    if (names(recipe.data).some((n) => names(o.data).includes(n))) return true;
    const b = main(o.data);
    const shared = [...a].filter((k) => b.has(k)).length;
    return recipe.country_code === o.country_code && shared / new Set([...a, ...b]).size >= 0.75;
  });
}
export const usesIngredient = (r: RecipeData, name: string) => r.ingredients.some((i) => keyMatches(ingredientKey(name), i.key));
