import { CATALOG } from "../src/lib/domain/catalog";
import { buildRecipe, COOKBOOK_SPECS, type Spec } from "../src/lib/domain/cookbook";
import { LOCAL_NAMES } from "../src/lib/domain/ingredient-names";
import { libraryColumns } from "../src/lib/domain/library";
import { LANGUAGES } from "../src/lib/i18n/languages";
import { RECIPES } from "./recipes";
import { COOKBOOKS, CUISINES, INGREDIENT_NOTES, REGIONS } from "./world";

/** Turns the starting content into SQL. `UPDATE_SEED=1 npm test` rewrites the migration; a test checks it's current. */
const q = (v: unknown): string =>
  v === null || v === undefined ? "null" : typeof v === "number" || typeof v === "boolean" ? String(v)
    : Array.isArray(v) ? (v.length ? `array[${v.map(q).join(",")}]` : "'{}'") : `'${(typeof v === "string" ? v : JSON.stringify(v)).replace(/'/g, "''")}'`;
const insert = (table: string, cols: string[], rows: unknown[][]) =>
  rows.length ? `insert into public.${table} (${cols.join(", ")}) values\n${rows.map((r) => `(${r.map(q).join(",")})`).join(",\n")}\non conflict do nothing;\n` : "";

const FIRST: Record<string, Partial<Spec>> = {
  "chicken-adobo": { local: "Adobong manok", technique: ["braise"], culture: "Every Filipino family has its own balance of vinegar, soy sauce and garlic." },
  "sinigang-na-hipon": { technique: ["simmer"], culture: "The sour fruit used for the broth changes from place to place: tamarind, guava, or green mango." },
  "ginisang-munggo": { technique: ["simmer"], culture: "Often cooked on Fridays, especially during Lent." },
  "tortang-talong": { technique: ["fry"] }, "pancit-bihon": { technique: ["stir_fry"], culture: "Noodles stand for long life, so they appear at birthdays." },
  "garlic-fried-rice": { local: "Sinangag", technique: ["stir_fry"] }, "kimchi-fried-rice": { local: "김치볶음밥", technique: ["stir_fry"] },
  "beef-bulgogi": { local: "불고기", technique: ["grill"] }, oyakodon: { local: "親子丼", technique: ["simmer"], culture: "The name means \"parent and child bowl\", for the chicken and the egg." },
  "miso-tofu-soup": { local: "味噌汁", technique: ["simmer"] }, "tomato-egg-stir-fry": { local: "番茄炒蛋", technique: ["stir_fry"], culture: "Often the first dish people in China learn to cook." },
  "spaghetti-aglio-olio": { technique: ["boil"], culture: "Tied to Naples, and a favourite late-night supper." }, "fridge-minestrone": { technique: ["simmer"] },
  "burger-bowl": { technique: ["fry"] }, "banana-oat-pancakes": { technique: ["fry"] }, "chickpea-coconut-curry": { technique: ["simmer"] }, "mango-yogurt-cups": { technique: ["no_cook"] }, "garlic-butter-salmon": { technique: ["fry"] },
};
const cuisines = CUISINES.split("\n").map((l) => l.split("|"));
const countryOf = new Map(cuisines.map(([code, name]) => [name, code]));
export const LIBRARY_SPECS: Spec[] = [...COOKBOOK_SPECS.map((s) => ({ ...s, country: countryOf.get(s.cuisine), ...FIRST[s.slug] })), ...RECIPES];

const storage = (c: (typeof CATALOG)[number]) =>
  c.category === "frozen" ? "Keep frozen until needed." : c.shelfDays === null ? "Keep sealed in a cool, dry cupboard." : ["meat", "seafood"].includes(c.category) ? `Refrigerate and use within about ${c.shelfDays} days, or freeze.` : `Keeps for about ${c.shelfDays} days when stored properly.`;

export function seedSql() {
  const english = new Intl.DisplayNames("en", { type: "region" });
  const notes = new Map(INGREDIENT_NOTES.split("\n").map((l) => { const [k, ...r] = l.split("|"); return [k, r] as const; }));
  for (const k of notes.keys()) if (!CATALOG.some((c) => c.key === k)) throw new Error(`Note for unknown ingredient "${k}"`);
  const recipes = LIBRARY_SPECS.map((s) => ({ s, r: buildRecipe(s) }));
  return [
    "-- Starting content. Generated from content/ by content/seed.ts: edit there, not here.\n",
    insert("languages", ["code", "name", "native_name", "speech_code", "rtl", "sort"], LANGUAGES.map((l, i) => [l.code, l.name, l.native, l.speech, !!l.rtl, i])),
    "alter table public.profiles add constraint profiles_language_known foreign key (language) references public.languages (code) on update cascade;\n",
    insert("world_regions", ["code", "name", "sort"], REGIONS.map(([c, n], i) => [c, n, i])),
    insert("countries", ["code", "name", "region_code"], REGIONS.flatMap(([region, , list]) => list.split(" ").map((c) => [c, english.of(c), region]))),
    insert("country_regions", ["country_code", "name"], cuisines.flatMap(([c, , , r]) => (r ? r.split(";").map((n) => [c, n]) : []))),
    insert("cuisines", ["name", "country_code", "description"], [...cuisines.map(([c, n, d]) => [n, c, d]), ["International", null, "Dishes that belong to no single country."]]),
    insert("ingredients", ["key", "name", "category", "unit", "shelf_days", "aliases", "parent", "traits", "origin_countries", "description", "substitutes", "storage", "built_in"],
      CATALOG.map((c) => { const [from = "", about = "", swap = ""] = notes.get(c.key) ?? []; return [c.key, c.name, c.category, c.unit, c.shelfDays, c.aliases, c.parent, c.traits, from ? from.split(",") : [], about, swap, storage(c), true]; })),
    insert("ingredient_translations", ["ingredient_key", "lang", "names"], LOCAL_NAMES.flatMap(([k, by]) => Object.entries(by).map(([l, n]) => [k, l, n]))),
    insert("library_recipes", ["slug", "title", "local_title", "country_code", "cuisine", "kind", "status", "data", "culture", "techniques", "search_text", "diets", "meals", "level"],
      recipes.map(({ s, r }) => [s.slug, s.title, s.local ?? null, s.country ?? null, s.cuisine, "home_version", "published", r.data, s.culture ?? "", s.technique ?? [], ...((c) => [c.search_text, c.diets, c.meals, c.level])(libraryColumns(r.data))])),
    `insert into public.library_recipe_sources (recipe_id, title, license, role)\nselect id, 'Written for PantryChef', 'Original PantryChef content', 'content' from public.library_recipes where slug = any(${q(recipes.map((x) => x.s.slug))});\n`,
    insert("cookbooks", ["slug", "title", "description", "background", "country_code", "region_code", "sort"], COOKBOOKS.map((b, i) => [b.slug, b.title, b.about, b.background, b.country ?? null, b.region ?? null, i])),
    ...COOKBOOKS.map((b) => `insert into public.cookbook_recipes (cookbook_slug, recipe_id) select ${q(b.slug)}, id from public.library_recipes where cuisine = any(${q(b.cuisines)}) on conflict do nothing;\n`),
  ].join("\n");
}
