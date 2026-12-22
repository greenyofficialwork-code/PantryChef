import "server-only";
import { cache } from "react";
import { extendCatalog, resolveIngredient, slug, type CatalogItem } from "../domain/catalog";
import { TECHNIQUE_LABELS, type Technique } from "../domain/recipe";
import type { RecipeTranslation } from "../domain/translation";
import { LIBRARY_BUCKET, SUPABASE_URL } from "../env";
import { localeTag } from "../i18n/languages";
import { requireUser, supabaseServer } from "../supabase/server";
import type { Cookbook, Country, LibraryRow, LibrarySource } from "./types";

/** Countries, cuisines, cookbooks and the shared recipe library. All of it comes from the database. */
function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}
export const publicImage = (path: string | null) => (path ? `${SUPABASE_URL}/storage/v1/object/public/${LIBRARY_BUCKET}/${path}` : null);

export const isAdmin = cache(async () => { await requireUser(); return (await (await supabaseServer()).rpc("is_admin")).data === true; });

const open = async () => {
  await requireUser();
  return supabaseServer();
};
export const getRegions = cache(async () => unwrap(await (await open()).from("world_regions").select("code, name").order("sort").returns<{ code: string; name: string }[]>()));
export const getCountries = cache(async () => unwrap(await (await open()).from("country_coverage").select("*").order("name").returns<Country[]>()));
export const getCuisines = cache(async () => unwrap(await (await open()).from("cuisines").select("name, country_code, description").order("name").returns<{ name: string; country_code: string | null; description: string }[]>()));
export const getCookbooks = cache(async () => unwrap(await (await open()).from("cookbooks").select("*, cookbook_recipes(count)").eq("published", true).order("sort").returns<(Cookbook & { cookbook_recipes: { count: number }[] })[]>()).map(({ cookbook_recipes: c, ...b }) => ({ ...b, recipes: c[0]?.count ?? 0 })));

/** Ingredients administrators added, so names, matching and allergy checks know them. Needed before any recipe is judged. */
export const loadIngredients = cache(async (): Promise<CatalogItem[]> => {
  const rows = unwrap(await (await open()).from("ingredients").select("key, name, category, unit, shelf_days, aliases, parent, traits").eq("built_in", false).limit(1000).returns<(Omit<CatalogItem, "shelfDays"> & { shelf_days: number | null })[]>());
  const items = rows.map(({ shelf_days, ...r }) => ({ ...r, shelfDays: shelf_days }));
  extendCatalog(items);
  return items;
});

const CARD = "id, slug, title, local_title, country_code, country_region, cuisine, kind, status, data, culture, techniques, contributor_name, image_path, image_credit, verified_at, version, created_at, updated_at";
export interface LibraryFilters { q?: string; region?: string; country?: string; cuisine?: string; technique?: string; level?: string; diet?: string; meal?: string; kind?: string }
export const PAGE_SIZE = 24;
const NOISE = new Set("food foods recipe recipes dish dishes cuisine cooking with from and the a an in of style traditional popular".split(" "));

/** Country names in English and the reader's language, so both "Japan" and "Japón" find the same place. */
export function countryNames(countries: Pick<Country, "code" | "name">[], lang: string) {
  const local = new Intl.DisplayNames(localeTag(lang), { type: "region", fallback: "none" });
  return new Map(countries.map((c) => [c.code, [slug(c.name), slug(local.of(c.code) ?? "")].filter(Boolean)]));
}

export async function searchLibrary(f: LibraryFilters, lang: string, page = 0): Promise<{ rows: LibraryRow[]; total: number; understood: string[] }> {
  const db = await open();
  const [countries, cuisines] = await Promise.all([getCountries(), getCuisines()]);
  let q = db.from("library_recipes").select(CARD, { count: "exact" }).eq("status", "published");
  if (f.region) q = q.in("country_code", countries.filter((c) => c.region_code === f.region).map((c) => c.code));
  if (f.country) q = q.eq("country_code", f.country);
  if (f.cuisine) q = q.eq("cuisine", f.cuisine);
  if (f.technique) q = q.contains("techniques", [f.technique]);
  if (f.level) q = q.eq("level", f.level);
  if (f.diet) q = q.contains("diets", [f.diet]);
  if (f.meal) q = q.contains("meals", [f.meal]);
  if (f.kind) q = q.eq("kind", f.kind);

  // Read the longest phrases we recognise first: "south africa" is a place, not two words.
  const words = slug(f.q ?? "").split(" ").filter((w) => w && !NOISE.has(w)).slice(0, 8);
  const names = countryNames(countries, lang);
  const understood: string[] = [];
  while (words.length) {
    let used = 0;
    for (let n = Math.min(4, words.length); n > 0 && !used; n--) {
      const phrase = words.slice(0, n).join(" ");
      const text = `search_text.ilike."%${phrase}%"`;
      const places = countries.filter((c) => names.get(c.code)!.includes(phrase)).map((c) => c.code);
      const region = (await getRegions()).find((r) => slug(r.name) === phrase || r.code === phrase);
      const cuisine = cuisines.find((c) => slug(c.name) === phrase);
      const technique = (Object.keys(TECHNIQUE_LABELS) as Technique[]).find((t) => slug(TECHNIQUE_LABELS[t]) === phrase || t.replace("_", " ") === phrase);
      const item = resolveIngredient(phrase);
      if (region) q = q.in("country_code", countries.filter((c) => c.region_code === region.code).map((c) => c.code));
      else if (places.length) q = q.or(`country_code.in.(${places.join(",")}),${text}`);
      else if (cuisine) q = q.or(`cuisine.eq."${cuisine.name.replace(/"/g, "")}",${text}`);
      else if (technique) q = q.or(`techniques.cs.{${technique}},${text}`);
      else if (item) {
        const kin = [item.key, item.parent].filter((k): k is string => !!k);
        const { data } = await db.from("library_recipe_ingredients").select("recipe_id").in("ingredient_key", kin).limit(300).returns<{ recipe_id: string }[]>();
        q = q.or([text, ...(data?.length ? [`id.in.(${data.map((d) => d.recipe_id).join(",")})`] : [])].join(","));
      } else if (n === 1) q = q.or(text);
      else continue;
      used = n;
      understood.push(phrase);
    }
    words.splice(0, used);
  }
  const { data, count, error } = await q.order("verified_at", { ascending: false, nullsFirst: false }).order("title").range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1).returns<LibraryRow[]>();
  if (error) throw new Error(error.message);
  return { rows: data ?? [], total: count ?? 0, understood };
}

export async function getNewest(limit = 6): Promise<LibraryRow[]> {
  return unwrap(await (await open()).from("library_recipes").select(CARD).eq("status", "published").order("created_at", { ascending: false }).order("slug").limit(limit).returns<LibraryRow[]>());
}
/** Most opened in the last two weeks. Empty until people have opened some. */
export async function getTrending(limit = 6): Promise<LibraryRow[]> {
  const db = await open();
  const top = unwrap(await db.from("trending_recipes").select("slug, opens").order("opens", { ascending: false }).limit(limit).returns<{ slug: string; opens: number }[]>());
  if (!top.length) return [];
  const rows = unwrap(await db.from("library_recipes").select(CARD).in("slug", top.map((t) => t.slug)).returns<LibraryRow[]>());
  return top.flatMap((t) => rows.filter((r) => r.slug === t.slug));
}

export async function getCountry(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) return null;
  const db = await open();
  const country = (await getCountries()).find((c) => c.code === code);
  if (!country) return null;
  const [regions, cuisines, ingredients, notes] = await Promise.all([
    db.from("country_regions").select("name").eq("country_code", code).order("name").returns<{ name: string }[]>(),
    getCuisines(),
    db.from("ingredients").select("key, name, description, substitutes, storage, traits").contains("origin_countries", [code]).order("name").limit(40).returns<{ key: string; name: string; description: string; substitutes: string; storage: string; traits: string[] }[]>(),
    db.from("countries").select("food_notes").eq("code", code).single<{ food_notes: string }>(),
  ]);
  return { country, notes: notes.data?.food_notes ?? "", regions: unwrap(regions).map((r) => r.name), cuisines: cuisines.filter((c) => c.country_code === code), ingredients: unwrap(ingredients) };
}

export async function getCookbook(id: string) {
  const db = await open();
  const book = unwrap(await db.from("cookbooks").select("*").eq("slug", id).maybeSingle<Cookbook>());
  if (!book) return null;
  const links = unwrap(await db.from("cookbook_recipes").select("recipe_id").eq("cookbook_slug", id).order("sort").limit(200).returns<{ recipe_id: string }[]>());
  const rows = links.length ? unwrap(await db.from("library_recipes").select(CARD).in("id", links.map((l) => l.recipe_id)).order("title").returns<LibraryRow[]>()) : [];
  return { book, rows };
}

/** Where a saved cookbook recipe came from: its claim, story and sources, plus a published translation if there is one. */
export async function getLibraryInfo(id: string | null, lang: string) {
  if (!id) return null;
  const db = await open();
  const row = unwrap(await db.from("library_recipes").select(CARD).eq("slug", id).maybeSingle<LibraryRow>());
  if (!row) return null;
  const [sources, tr] = await Promise.all([
    db.from("library_recipe_sources").select("title, url, license, role").eq("recipe_id", row.id).order("id").returns<LibrarySource[]>(),
    db.from("library_recipe_translations").select("data, version").eq("recipe_id", row.id).eq("lang", lang).maybeSingle<{ data: RecipeTranslation; version: number }>(),
  ]);
  return { row, sources: unwrap(sources), translation: tr.data && tr.data.version === row.version ? tr.data.data : null };
}
