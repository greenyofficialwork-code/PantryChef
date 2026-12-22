import "server-only";
import { cache } from "react";
import { MEDIA_BUCKET } from "../env";
import { loadIngredients, publicImage } from "./world";
import { matchRecipe, rankRecipes } from "../domain/matching";
import { conflicts } from "../domain/safety";
import { getToday, requireUser, supabaseServer } from "../supabase/server";
import type { Collection, CookingSession, LibraryRow, PantryItem, Profile, RecipeCardData, RecipeRow, ShoppingItem } from "./types";

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export const getProfile = cache(async (): Promise<Profile> => {
  // Everything judged against someone's allergies needs the full list of ingredients first.
  const [user] = await Promise.all([requireUser(), loadIngredients()]);
  const db = await supabaseServer();
  return unwrap(await db.from("profiles").select("*").eq("id", user.id).single<Profile>());
});

export const getPantry = cache(async (): Promise<PantryItem[]> => {
  await requireUser();
  const db = await supabaseServer();
  return unwrap(await db.from("pantry_items").select("*").order("name").returns<PantryItem[]>());
});

export type RecipeListKind = "recent" | "viewed" | "favorites" | "all";
export async function getRecipes(kind: RecipeListKind, limit = 24): Promise<RecipeRow[]> {
  await requireUser();
  const db = await supabaseServer();
  let q = db.from("recipes").select("*");
  if (kind === "favorites") q = q.eq("is_favorite", true).order("updated_at", { ascending: false });
  else if (kind === "viewed") q = q.not("last_viewed_at", "is", null).order("last_viewed_at", { ascending: false });
  else if (kind === "recent") q = q.eq("source", "ai").order("created_at", { ascending: false });
  else q = q.order("created_at", { ascending: false });
  return unwrap(await q.limit(limit).returns<RecipeRow[]>());
}

export async function getRecipe(id: string): Promise<RecipeRow | null> {
  await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await supabaseServer();
  return unwrap(await db.from("recipes").select("*").eq("id", id).maybeSingle<RecipeRow>());
}

export async function signPaths(paths: (string | null)[]): Promise<Map<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  if (!list.length) return new Map();
  const db = await supabaseServer();
  const { data } = await db.storage.from(MEDIA_BUCKET).createSignedUrls(list, 3600);
  return new Map((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
}

export async function toCards(rows: RecipeRow[]): Promise<RecipeCardData[]> {
  const [pantry, today, profile, urls] = await Promise.all([getPantry(), getToday(), getProfile(), signPaths(rows.map((r) => r.image_path))]);
  return rows.map((r) => ({
    id: r.id, slug: r.cookbook_slug, data: r.data, source: r.source, isFavorite: r.is_favorite,
    imageUrl: r.image_path ? (urls.get(r.image_path) ?? null) : null,
    match: matchRecipe(r.data, pantry, today),
    conflicts: conflicts(r.data.ingredients.map((i) => i.name), profile),
  }));
}

/** Built-in recipes that suit this user's allergies and diet, best match first. */
export async function getCookbookCards(): Promise<RecipeCardData[]> {
  const db = await supabaseServer();
  const rows = unwrap(await db.from("library_recipes").select("slug, data, kind, image_path").eq("status", "published").order("created_at", { ascending: false }).limit(300).returns<LibraryPick[]>());
  return rankRecipes((await libraryCards(rows)).filter((c) => !c.conflicts.length), await getProfile());
}

type LibraryPick = Pick<LibraryRow, "slug" | "data" | "kind" | "image_path">;
/** Library recipes as cards, matched to this user's pantry and checked against their allergies. */
export async function libraryCards(rows: LibraryPick[]): Promise<RecipeCardData[]> {
  const [pantry, today, profile] = await Promise.all([getPantry(), getToday(), getProfile()]);
  return rows.map((r) => ({
    id: null, slug: r.slug, data: r.data, source: "cookbook", isFavorite: false, kind: r.kind, imageUrl: publicImage(r.image_path),
    conflicts: conflicts(r.data.ingredients.map((i) => i.name), profile), match: matchRecipe(r.data, pantry, today),
  }));
}

export async function getShopping(): Promise<ShoppingItem[]> {
  await requireUser();
  const db = await supabaseServer();
  return unwrap(await db.from("shopping_items").select("*").order("created_at").returns<ShoppingItem[]>());
}

export async function getSessions(limit = 50): Promise<CookingSession[]> {
  await requireUser();
  const db = await supabaseServer();
  return unwrap(await db.from("cooking_sessions").select("*").neq("status", "abandoned").order("started_at", { ascending: false }).limit(limit).returns<CookingSession[]>());
}

export async function getActiveSession(recipeId: string): Promise<CookingSession | null> {
  await requireUser();
  const db = await supabaseServer();
  return unwrap(await db.from("cooking_sessions").select("*").eq("recipe_id", recipeId).eq("status", "active").maybeSingle<CookingSession>());
}

export async function getCollections(): Promise<Collection[]> {
  await requireUser();
  const db = await supabaseServer();
  const rows = unwrap(await db.from("collections").select("id, name, collection_recipes(recipe_id)").order("name").returns<{ id: string; name: string; collection_recipes: { recipe_id: string }[] }[]>());
  return rows.map((r) => ({ id: r.id, name: r.name, recipeIds: r.collection_recipes.map((c) => c.recipe_id) }));
}

export async function getChat(limit = 40): Promise<{ id: number; role: "user" | "assistant"; content: string }[]> {
  await requireUser();
  const db = await supabaseServer();
  const rows = unwrap(await db.from("chat_messages").select("id, role, content").order("id", { ascending: false }).limit(limit).returns<{ id: number; role: "user" | "assistant"; content: string }[]>());
  return rows.reverse();
}
