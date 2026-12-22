import { type Allergen, type Trait, getCatalogItem, resolveIngredient, slug } from "./catalog";

/**
 * Deterministic allergy and diet checks. The AI is told about restrictions, but we never rely on it:
 * anything it returns is screened here first.
 */
export const DIETS = {
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  pescatarian: "Pescatarian",
  halal: "Halal",
  no_pork: "No pork",
  no_beef: "No beef",
  gluten_free: "Gluten-free",
  dairy_free: "Dairy-free",
  low_carb: "Low-carb",
} as const;
export type Diet = keyof typeof DIETS;

const FORBIDDEN: Record<Diet, Trait[]> = {
  vegetarian: ["meat", "pork", "beef", "fish", "shellfish"],
  vegan: ["meat", "pork", "beef", "fish", "shellfish", "dairy", "egg", "animal"],
  pescatarian: ["meat", "pork", "beef"],
  halal: ["pork", "alcohol"],
  no_pork: ["pork"],
  no_beef: ["beef"],
  gluten_free: ["gluten"],
  dairy_free: ["dairy"],
  low_carb: ["high_carb"],
};

/** Word patterns for ingredients the catalog doesn't list, and brand or compound names. */
const WORDS: [Trait, RegExp][] = [
  ["pork", /\b(pork|bacon|ham|prosciutto|pancetta|lard|chicharon|lechon|baboy|liempo|longganisa|tocino|salami|pepperoni|gelatin)\b/],
  ["beef", /\b(beef|baka|veal|steak|brisket|tapa|oxtail)\b/],
  ["meat", /\b(meat|meatballs?|chicken|manok|turkey|duck|lamb|goat|kambing|pork|bacon|ham|prosciutto|pancetta|lard|chicharon|lechon|baboy|liempo|longganisa|tocino|salami|pepperoni|beef|baka|veal|steak|brisket|tapa|oxtail|sausages?|liver|giniling|gelatin)\b/],
  ["fish", /\b(fish|isda|tuna|salmon|anchov(y|ies)|bangus|tilapia|cod|mackerel|sardines?|dashi|bonito|patis|tuyo|tinapa|dilis|galunggong|caviar)\b/],
  ["shellfish", /\b(shellfish|shrimps?|prawns?|crabs?|lobster|squid|pusit|octopus|clams?|mussels?|tahong|oysters?|scallops?|hipon|bagoong|alamang|crayfish)\b/],
  ["dairy", /\b(milk|cheese|butter|cream|yogh?urt|ghee|whey|casein|feta|ricotta|brie|gouda|keso|gatas|custard|parmesan|mozzarella)\b/],
  ["egg", /\b(eggs?|itlog|mayonnaise|mayo|aioli|meringue)\b/],
  ["gluten", /\b(wheat|flour|bread|breadcrumbs|panko|noodles?|pasta|spaghetti|couscous|barley|rye|seitan|semolina|soy sauce|toyo|crackers?|bun|buns|tortillas?|udon|ramen|wrappers?|cake|cookies?|biscuits?|beer)\b/],
  ["peanut", /\b(peanuts?|mani|satay|kare kare mix)\b/],
  ["tree_nut", /\b(almonds?|cashews?|walnuts?|pecans?|pistachios?|hazelnuts?|macadamias?|pili|pine nuts?|nutella|praline|kasuy|mixed nuts)\b/],
  ["soy", /\b(soy|soya|tofu|tokwa|tempeh|edamame|miso|taho|toyo|tausi|teriyaki)\b/],
  ["sesame", /\b(sesame|tahini|linga)\b/],
  ["alcohol", /\b(wine|beer|sake|rum|vodka|brandy|whisk(e)?y|liqueur|gin|mirin|sherry)\b/],
  ["animal", /\b(honey|milk|cheese|butter|cream|eggs?|gelatin|fish|shrimps?|meat)\b/],
];
/** Phrases that contain an allergen word but are not that allergen. */
const HARMLESS =
  /\b(coconut (milk|cream)|gata|almond milk|soy milk|oat milk|peanut butter|almond butter|cocoa butter|cream of tartar|butternut squash|rice (noodles?|flour|vermicelli)|glass noodles|almond flour|coconut flour|corn tortillas?|wine vinegar|cooked|eggplants?|butter lettuce|gluten free \w+|vegan \w+|dairy free \w+)\b/g;
/** ...but these harmless-for-dairy phrases still carry a nut or soy allergen. */
const STILL: [Trait, RegExp][] = [
  ["tree_nut", /\balmond (milk|butter|flour)\b/],
  ["peanut", /\bpeanut butter\b/],
  ["soy", /\bsoy milk\b/],
];

export function traitsOf(name: string): Set<Trait> {
  const traits = new Set<Trait>(resolveIngredient(name)?.traits ?? []);
  const text = slug(name);
  for (const [t, re] of STILL) if (re.test(text)) traits.add(t);
  if (!resolveIngredient(name)) {
    const rest = text.replace(HARMLESS, " ");
    for (const [t, re] of WORDS) if (re.test(rest)) traits.add(t);
  }
  return traits;
}

const isKnownAllergen = (a: string): a is Allergen =>
  ["gluten", "dairy", "egg", "fish", "shellfish", "peanut", "tree_nut", "soy", "sesame"].includes(a);

/** Ingredient names that conflict with the user's allergies (known allergens or free-text ones like "mango"). */
export function violatesAllergies(names: string[], allergies: string[]): string[] {
  return names.filter((name) => {
    const traits = traitsOf(name);
    const text = ` ${slug(name)} `;
    const key = resolveIngredient(name)?.key;
    return allergies.some((a) => {
      if (isKnownAllergen(a)) return traits.has(a);
      const custom = slug(a);
      if (!custom) return false;
      const other = resolveIngredient(a);
      return text.includes(` ${custom}`) || (!!other && (other.key === key || getCatalogItem(key ?? "")?.parent === other.key));
    });
  });
}

export function violatesDiet(names: string[], diets: string[]): string[] {
  return names.filter((name) => {
    const traits = traitsOf(name);
    return diets.some((d) => FORBIDDEN[d as Diet]?.some((t) => traits.has(t)));
  });
}

export const conflicts = (names: string[], prefs: { allergies: string[]; dietary: string[] }) => [
  ...new Set([...violatesAllergies(names, prefs.allergies), ...violatesDiet(names, prefs.dietary)]),
];

/**
 * Allergens mentioned in cooking steps that no listed ingredient accounts for, such as "add a splash of
 * fish sauce" when fish sauce isn't in the list. ("Add the noodles" is fine if rice noodles are listed.)
 */
export function unexplainedAllergens(instructions: string[], ingredientNames: string[], allergies: string[]): string[] {
  const listed = slug(ingredientNames.join(" "));
  const text = slug(instructions.join(" . ")).replace(HARMLESS, " ");
  return allergies.filter((a) => {
    if (!isKnownAllergen(a)) return !!slug(a) && ` ${text} `.includes(` ${slug(a)}`);
    const re = WORDS.find(([t]) => t === a)![1];
    return [...text.matchAll(new RegExp(re, "g"))].some((m) => !listed.includes(m[0].replace(/s$/, "")));
  });
}
