"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { act, must, UserError, valid } from "@/lib/data/action";
import type { LibraryRow, RecipeRow } from "@/lib/data/types";
import { isAdmin } from "@/lib/data/world";
import { ALLERGENS, CATALOG, CATEGORY_KEYS, slug } from "@/lib/domain/catalog";
import { KIND_KEYS, libraryColumns, slugify } from "@/lib/domain/library";
import { MEALS, type RecipeData, TECHNIQUES } from "@/lib/domain/recipe";
import { readSubmission, recipeFormSchema, recipeFromForm, unlistedAllergens, type RecipeForm } from "@/lib/domain/submission";
import { UNIT_KEYS } from "@/lib/domain/units";
import { LIBRARY_BUCKET, MEDIA_BUCKET } from "@/lib/env";
import { LANGUAGE_CODES } from "@/lib/i18n/languages";

/** Every write here is also checked by row level security, so skipping this file wouldn't help anyone. */
const admin: typeof act = (fn) =>
  act(async (db, user) => {
    if (!(await isAdmin())) throw new UserError("Only administrators can do that.");
    const out = await fn(db, user);
    revalidatePath("/", "layout");
    return out;
  });
type Db = Parameters<Parameters<typeof act>[0]>[0];
const text = (max: number) => z.string().trim().max(max);
const id = z.uuid();
const country = z.string().regex(/^[A-Z]{2}$/).nullable();

async function freeSlug(db: Db, title: string) {
  const base = slugify(title);
  const taken = new Set(must(await db.from("library_recipes").select("slug").like("slug", `${base}%`).returns<{ slug: string }[]>())!.map((r) => r.slug));
  for (let n = 1; ; n++) if (!taken.has(n === 1 ? base : `${base}-${n}`)) return n === 1 ? base : `${base}-${n}`;
}
async function ensureCuisine(db: Db, name: string, country_code: string | null) {
  must(await db.from("cuisines").upsert({ name, country_code }, { onConflict: "name", ignoreDuplicates: true }));
}

const meta = z.object({
  kind: z.enum(KIND_KEYS), status: z.enum(["draft", "published", "archived"]), culture: text(2000), country_region: text(80).nullable().transform((v) => v || null),
  techniques: z.array(z.enum(TECHNIQUES)), image_path: z.string().max(200).nullable(), image_credit: text(200).nullable().transform((v) => v || null),
  cookbooks: z.array(z.string().max(80)), verified: z.boolean(),
  sources: z.array(z.object({ title: text(300).min(1, "Every source needs a title."), url: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Source links must start with http:// or https://" })]).nullable().transform((v) => v || null), license: text(200).min(1, "Every source needs a licence. Write “Cited only” if you're just referring to it."), role: z.enum(["evidence", "content"]) })).max(20),
});
export async function saveLibraryRecipe(recipeId: string | null, raw: { form: RecipeForm; meta: z.input<typeof meta> }) {
  return admin(async (db, user) => {
    const form = valid(recipeFormSchema, raw.form);
    const m = valid(meta, raw.meta);
    const old = recipeId ? must(await db.from("library_recipes").select("*").eq("id", valid(id, recipeId)).single<LibraryRow>()) : null;
    const data = recipeFromForm(form, old?.data);
    if (!data) throw new UserError("A recipe needs at least two ingredients and two steps.");
    if (m.status === "published" && unlistedAllergens(data).length) throw new UserError("The steps mention an allergen that isn't in the ingredient list. Fix that before publishing.");
    if (["traditional", "regional"].includes(m.kind) && !m.verified) throw new UserError("Only a recipe you've checked against a source can be called traditional or regional. Tick “I checked this” first.");
    if (m.verified && !m.sources.some((s) => s.role === "evidence")) throw new UserError("Add the source you checked this recipe against.");
    await ensureCuisine(db, data.cuisine, form.country_code);
    // Compare without caring about key order, so saving unchanged text isn't a new version.
    const flat = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));
    const row = {
      ...libraryColumns(data), ...(old && flat(old.data) === flat(data) ? {} : { data }), country_code: form.country_code, country_region: m.country_region, cuisine: data.cuisine,
      culture: m.culture, techniques: m.techniques, image_path: m.image_path, image_credit: m.image_credit,
    };
    // Unverified first: the database refuses to verify until the sources are in place.
    const plain = ["traditional", "regional"].includes(m.kind) ? "home_version" : m.kind;
    const saved = old
      ? must(await db.from("library_recipes").update({ ...row, kind: plain, verified_at: null, verified_by: null, status: m.verified ? old.status : m.status }).eq("id", old.id).select("id").single<{ id: string }>())!
      : must(await db.from("library_recipes").insert({ ...row, data, kind: plain, slug: await freeSlug(db, data.title), status: "draft" }).select("id").single<{ id: string }>())!;
    must(await db.from("library_recipe_sources").delete().eq("recipe_id", saved.id));
    if (m.sources.length) must(await db.from("library_recipe_sources").insert(m.sources.map((s) => ({ ...s, recipe_id: saved.id }))));
    must(await db.from("library_recipes").update({ status: m.status, kind: m.kind, ...(m.verified ? { verified_at: new Date().toISOString(), verified_by: user.id } : {}) }).eq("id", saved.id));
    must(await db.from("cookbook_recipes").delete().eq("recipe_id", saved.id));
    if (m.cookbooks.length) must(await db.from("cookbook_recipes").insert(m.cookbooks.map((c) => ({ cookbook_slug: c, recipe_id: saved.id }))));
    return { id: saved.id };
  });
}
export async function deleteLibraryRecipe(recipeId: string) {
  const res = await admin(async (db) => {
    const row = must(await db.from("library_recipes").delete().eq("id", valid(id, recipeId)).select("image_path").maybeSingle<{ image_path: string | null }>());
    if (row?.image_path) await db.storage.from(LIBRARY_BUCKET).remove([row.image_path]);
  });
  if (!res.ok) return res;
  redirect("/admin/recipes");
}
export async function restoreVersion(recipeId: string, version: number) {
  return admin(async (db) => {
    const old = must(await db.from("library_recipe_versions").select("data").eq("recipe_id", valid(id, recipeId)).eq("version", valid(z.number().int(), version)).single<{ data: RecipeData }>())!;
    must(await db.from("library_recipes").update({ data: old.data, ...libraryColumns(old.data), cuisine: old.data.cuisine }).eq("id", recipeId));
  });
}
/** Adds one of the administrator's own generated recipes to the library, labelled as AI. */
export async function addAiRecipe(recipeId: string) {
  return admin(async (db) => {
    const r = must(await db.from("recipes").select("data, source").eq("id", valid(id, recipeId)).eq("source", "ai").single<Pick<RecipeRow, "data" | "source">>())!;
    if (r.data.lang && r.data.lang !== "en") throw new UserError("Library recipes are kept in English. Generate this one with your language set to English.");
    const known = r.data.country_code ? must(await db.from("countries").select("code").eq("code", r.data.country_code).maybeSingle<{ code: string }>()) : null;
    await ensureCuisine(db, r.data.cuisine, known?.code ?? null);
    const row = must(await db.from("library_recipes").insert({ slug: await freeSlug(db, r.data.title), ...libraryColumns(r.data), data: r.data, country_code: known?.code ?? null, cuisine: r.data.cuisine, kind: "ai", status: "draft" }).select("id").single<{ id: string }>())!;
    must(await db.from("library_recipe_sources").insert({ recipe_id: row.id, title: "Generated with AI in PantryChef", license: "Original PantryChef content", role: "content" }));
    return row;
  });
}

export async function reviewSubmission(submissionId: string, approve: boolean, note: string) {
  return admin(async (db) => {
    const s = must(await db.from("recipe_submissions").select("*").eq("id", valid(id, submissionId)).eq("status", "pending").maybeSingle<Submission>());
    if (!s) throw new UserError("Someone has already reviewed this one.");
    const reviewer_note = valid(text(1000), note);
    if (!approve && reviewer_note.length < 5) throw new UserError("Tell the contributor why, so they can fix it.");
    let library_id: string | null = null;
    if (approve) {
      const data = readSubmission(s.data);
      if (!data) throw new UserError("This recipe is damaged and can't be published.");
      if (unlistedAllergens(data).length) throw new UserError("The steps mention an allergen that isn't in the ingredient list, so this can't be published.");
      let image_path: string | null = null;
      if (s.photo_path) {
        const { data: file } = await db.storage.from(MEDIA_BUCKET).download(s.photo_path);
        const path = `community/${s.id}.jpg`;
        if (file && !(await db.storage.from(LIBRARY_BUCKET).upload(path, file, { contentType: "image/jpeg", upsert: true })).error) image_path = path;
      }
      await ensureCuisine(db, data.cuisine, s.country_code);
      library_id = must(await db.from("library_recipes").insert({
        slug: await freeSlug(db, data.title), ...libraryColumns(data), data, country_code: s.country_code, country_region: s.country_region, cuisine: data.cuisine, culture: s.culture,
        kind: "community", status: "published", contributor: s.user_id, contributor_name: s.credit_name, image_path, image_credit: image_path ? s.credit_name : null,
      }).select("id").single<{ id: string }>())!.id;
      must(await db.from("library_recipe_sources").insert({ recipe_id: library_id, title: s.source_note, license: "Shared by its contributor for use in PantryChef", role: "content" }));
    }
    must(await db.from("recipe_submissions").update({ status: approve ? "approved" : "rejected", reviewer_note, reviewed_at: new Date().toISOString(), library_id }).eq("id", s.id));
  });
}
export interface Submission {
  id: string; user_id: string; title: string; local_title: string | null; country_code: string; country_region: string | null; data: unknown; culture: string; source_note: string; credit_name: string;
  photo_path: string | null; status: "pending" | "approved" | "rejected"; reviewer_note: string; library_id: string | null; created_at: string;
}

const book = z.object({ slug: z.string().regex(/^[a-z0-9-]{2,80}$/).nullable(), title: text(120).min(1, "Name the cookbook."), description: text(1000), background: text(4000), country_code: country, region_code: z.string().max(40).nullable(), published: z.boolean() });
export async function saveCookbook(raw: z.input<typeof book>) {
  return admin(async (db) => {
    const { slug: key, ...b } = valid(book, raw);
    must(await (key ? db.from("cookbooks").update(b).eq("slug", key) : db.from("cookbooks").insert({ ...b, slug: slugify(b.title) })));
  });
}
export const deleteCookbook = async (key: string) => admin(async (db) => void must(await db.from("cookbooks").delete().eq("slug", key)));

const cuisine = z.object({ name: text(60).min(1, "Name the cuisine."), country_code: country, description: text(2000) });
export const saveCuisine = async (raw: z.input<typeof cuisine>) => admin(async (db) => void must(await db.from("cuisines").upsert(valid(cuisine, raw), { onConflict: "name" })));
export const deleteCuisine = async (name: string) =>
  admin(async (db) => {
    const { error } = await db.from("cuisines").delete().eq("name", name);
    if (error?.code === "23503") throw new UserError("Recipes still use this cuisine. Move them first.");
    if (error) throw error;
  });
const place = z.object({ code: z.string().regex(/^[A-Z]{2}$/), food_notes: text(2000), regions: z.array(text(80).min(1)).max(60) });
export async function saveCountry(raw: z.input<typeof place>) {
  return admin(async (db) => {
    const c = valid(place, raw);
    must(await db.from("countries").update({ food_notes: c.food_notes }).eq("code", c.code));
    must(await db.from("country_regions").delete().eq("country_code", c.code));
    if (c.regions.length) must(await db.from("country_regions").insert([...new Set(c.regions)].map((name) => ({ country_code: c.code, name }))));
  });
}

const food = z.object({
  name: text(80).min(1, "Name the ingredient."), category: z.enum(CATEGORY_KEYS), unit: z.enum(UNIT_KEYS), shelf_days: z.number().int().min(1).max(3650).nullable(), aliases: z.array(text(80).min(1)).max(20),
  parent: text(80).nullable().transform((v) => v || null), traits: z.array(z.enum([...Object.keys(ALLERGENS), "meat", "beef", "pork", "alcohol", "animal", "high_carb"])).max(20), origin_countries: z.array(z.string().regex(/^[A-Z]{2}$/, "Use two-letter country codes, such as TH.")).max(60), description: text(1000), substitutes: text(500), storage: text(500),
});
export async function saveIngredient(raw: z.input<typeof food>) {
  return admin(async (db) => {
    const f = valid(food, raw);
    const key = slug(f.name);
    const builtIn = must(await db.from("ingredients").select("built_in").eq("key", key).maybeSingle<{ built_in: boolean }>())?.built_in;
    // Allergens of built-in foods are part of the app's tested safety rules, so only the notes can change here.
    if (builtIn) return void must(await db.from("ingredients").update({ origin_countries: f.origin_countries, description: f.description, substitutes: f.substitutes, storage: f.storage }).eq("key", key));
    if (f.parent && !CATALOG.some((c) => c.key === f.parent)) throw new UserError(`“${f.parent}” isn't an ingredient the app knows.`);
    must(await db.from("ingredients").upsert({ ...f, key, built_in: false }, { onConflict: "key" }));
  });
}
export const deleteIngredient = async (key: string) => admin(async (db) => void must(await db.from("ingredients").delete().eq("key", key).eq("built_in", false)));
export async function saveIngredientNames(raw: { key: string; lang: string; names: string[] }) {
  return admin(async (db) => {
    const v = valid(z.object({ key: text(80).min(1), lang: z.enum(LANGUAGE_CODES), names: z.array(text(80).min(1)).max(10) }), raw);
    if (!v.names.length) must(await db.from("ingredient_translations").delete().eq("ingredient_key", v.key).eq("lang", v.lang));
    else must(await db.from("ingredient_translations").upsert({ ingredient_key: v.key, lang: v.lang, names: v.names }, { onConflict: "ingredient_key,lang" }));
  });
}
export async function setTranslationReviewed(recipeId: string, lang: string, reviewed: boolean) {
  return admin(async (db) => void must(await db.from("library_recipe_translations").update({ reviewed }).eq("recipe_id", valid(id, recipeId)).eq("lang", lang)));
}

const imported = z.array(z.object({
  title: z.string(), local_title: z.string().nullable().default(null), description: z.string(), country_code: country.default(null), cuisine: z.string(), meal_types: z.array(z.enum(MEALS)).default(["dinner"]),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"), prep_minutes: z.number().default(0), cook_minutes: z.number().default(0), rest_minutes: z.number().default(0), servings: z.number().int(),
  ingredients: z.array(z.string()), steps: z.array(z.string()), culture: z.string().max(2000).default(""), source_url: z.url({ protocol: /^https?$/ }).nullable().default(null),
})).min(1, "There are no recipes in that file.").max(200, "Import up to 200 recipes at a time.");
/** Adds recipes from a permitted source as drafts. The licence is required and shown on every one of them. */
export async function importRecipes(raw: { json: string; source: string; license: string; permitted: boolean }) {
  return admin(async (db) => {
    const { source, license } = valid(z.object({ source: text(300).min(3, "Name the source."), license: text(200).min(2, "Say which licence allows this.") }), raw);
    if (raw.permitted !== true) throw new UserError("Confirm that the licence allows this use.");
    let json: unknown;
    try { json = JSON.parse(raw.json); } catch { throw new UserError("That isn't valid JSON."); }
    const list = valid(imported, json);
    const existing = new Set(must(await db.from("library_recipes").select("title").limit(10_000).returns<{ title: string }[]>())!.map((r) => slug(r.title)));
    const codes = new Set(must(await db.from("countries").select("code").returns<{ code: string }[]>())!.map((c) => c.code));
    const added: string[] = [];
    const skipped: string[] = [];
    for (const r of list) {
      const form = recipeFormSchema.safeParse({ ...r, country_code: r.country_code && codes.has(r.country_code) ? r.country_code : null, ingredients: r.ingredients.join("\n"), steps: r.steps.map((s) => ({ title: "", instruction: s, safety_note: null })) });
      const data = form.success ? recipeFromForm(form.data) : null;
      if (!form.success || !data) { skipped.push(`${r.title}: ${form.success ? "needs two ingredients and two steps" : form.error.issues[0].message}`); continue; }
      // Many datasets give no times. The timers in the steps are a fair start; the draft is reviewed anyway.
      if (!data.total_minutes) data.cook_minutes = data.total_minutes = Math.ceil(data.steps.reduce((n, s) => n + (s.timer_seconds ?? 0), 0) / 60);
      if (existing.has(slug(data.title))) { skipped.push(`${r.title}: already in the library`); continue; }
      existing.add(slug(data.title));
      await ensureCuisine(db, data.cuisine, form.data.country_code);
      const row = must(await db.from("library_recipes").insert({ slug: await freeSlug(db, data.title), ...libraryColumns(data), data, country_code: form.data.country_code, cuisine: data.cuisine, culture: r.culture, kind: "open_source", status: "draft" }).select("id").single<{ id: string }>())!;
      must(await db.from("library_recipe_sources").insert({ recipe_id: row.id, title: source, url: r.source_url, license, role: "content" }));
      added.push(data.title);
    }
    return { added, skipped };
  });
}
