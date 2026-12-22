"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { act, must, UserError, valid } from "@/lib/data/action";
import type { RecipeData } from "@/lib/domain/recipe";
import { MEDIA_BUCKET } from "@/lib/env";

const uuid = z.uuid();

/** Cookbook recipes become the user's own copy when opened, so favourites, notes and history all just work. */
export async function openCookbookRecipe(slug: string) {
  const res = await act(async (db) => {
    const recipe = must(await db.from("library_recipes").select("title, data").eq("slug", slug).eq("status", "published").maybeSingle<{ title: string; data: RecipeData }>());
    if (!recipe) throw new UserError("That recipe doesn't exist.");
    must(await db.from("recipes").upsert({ source: "cookbook", cookbook_slug: slug, title: recipe.title, data: recipe.data }, { onConflict: "user_id,cookbook_slug", ignoreDuplicates: true }));
    await db.rpc("record_library_open", { p_slug: slug }); // Only a count. If it fails, opening the recipe still works.
    return must(await db.from("recipes").select("id").eq("cookbook_slug", slug).single<{ id: string }>())!.id;
  });
  if (!res.ok) throw new Error(res.error);
  redirect(`/recipes/${res.data}`);
}

export async function markViewed(id: string) {
  return act(async (db) => void must(await db.from("recipes").update({ last_viewed_at: new Date().toISOString() }).eq("id", valid(uuid, id))));
}

export async function updateRecipe(id: string, patch: { is_favorite?: boolean; rating?: number | null; notes?: string }) {
  return act(async (db) => {
    const p = valid(z.object({ is_favorite: z.boolean(), rating: z.number().int().min(1).max(5).nullable(), notes: z.string().max(4000, "Keep notes under 4,000 characters.") }).partial(), patch);
    must(await db.from("recipes").update(p).eq("id", valid(uuid, id)));
    revalidatePath("/", "layout");
  });
}

export async function deleteRecipe(id: string) {
  const res = await act(async (db) => {
    const rows = must(await db.from("recipes").delete().eq("id", valid(uuid, id)).select("image_path"));
    const path = rows?.[0]?.image_path;
    if (path) await db.storage.from(MEDIA_BUCKET).remove([path]);
    revalidatePath("/", "layout");
  });
  if (!res.ok) return res;
  redirect("/favorites?tab=generated");
}

export async function createCollection(name: string, recipeId?: string) {
  return act(async (db) => {
    const res = await db.from("collections").insert({ name: valid(z.string().trim().min(1, "Give the collection a name.").max(60), name) }).select("id").single<{ id: string }>();
    if (res.error?.code === "23505") throw new UserError("You already have a collection with that name.");
    const { id } = must(res)!;
    if (recipeId) must(await db.from("collection_recipes").insert({ collection_id: id, recipe_id: valid(uuid, recipeId) }));
    revalidatePath("/", "layout");
    return id;
  });
}

export async function deleteCollection(id: string) {
  return act(async (db) => {
    must(await db.from("collections").delete().eq("id", valid(uuid, id)));
    revalidatePath("/", "layout");
  });
}

export async function setInCollection(collectionId: string, recipeId: string, included: boolean) {
  return act(async (db) => {
    const row = { collection_id: valid(uuid, collectionId), recipe_id: valid(uuid, recipeId) };
    must(included ? await db.from("collection_recipes").upsert(row, { ignoreDuplicates: true }) : await db.from("collection_recipes").delete().match(row));
    revalidatePath("/", "layout");
  });
}
