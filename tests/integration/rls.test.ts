import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

/** Proves one user can't touch another's data. Needs a local Supabase: see the README. */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
if (!/127\.0\.0\.1|localhost/.test(url ?? "")) throw new Error("These tests create users, so they only run against a local Supabase.");

const newUser = async () => {
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signUp({ email: `rls-${crypto.randomUUID()}@example.com`, password: "correct-horse-battery" });
  if (error) throw error;
  return { db, id: data.user!.id };
};
const row = { name: "Garlic", item_key: "garlic", category: "vegetables", quantity: 3, unit: "clove" };

describe("row level security", () => {
  let a: { db: SupabaseClient; id: string };
  let b: { db: SupabaseClient; id: string };
  const anon = createClient(url, key, { auth: { persistSession: false } });
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    [a, b] = await Promise.all([newUser(), newUser()]);
    ids.pantry_items = (await a.db.from("pantry_items").insert(row).select("id").single()).data!.id;
    ids.recipes = (await a.db.from("recipes").insert({ source: "ai", title: "Secret adobo", data: {} }).select("id").single()).data!.id;
    ids.collections = (await a.db.from("collections").insert({ name: "Mine" }).select("id").single()).data!.id;
    ids.shopping_items = (await a.db.from("shopping_items").insert({ name: "Salt", item_key: "salt" }).select("id").single()).data!.id;
    ids.cooking_sessions = (await a.db.from("cooking_sessions").insert({ recipe_id: ids.recipes, recipe_title: "x", servings: 2 }).select("id").single()).data!.id;
    await a.db.from("chat_messages").insert({ role: "user", content: "hi" });
  });

  it("creates a profile for each new user, visible only to them", async () => {
    expect((await a.db.from("profiles").select("id")).data).toEqual([{ id: a.id }]);
    expect((await b.db.from("profiles").update({ display_name: "hacked" }).eq("id", a.id).select()).data).toEqual([]);
  });
  it.each(["pantry_items", "recipes", "collections", "shopping_items", "cooking_sessions", "chat_messages", "ai_usage"])("%s is hidden from other users and visitors", async (table) => {
    expect((await b.db.from(table).select("*")).data).toEqual([]);
    expect((await anon.from(table).select("*")).data ?? []).toEqual([]);
  });
  it.each(["pantry_items", "recipes", "collections", "shopping_items", "cooking_sessions"])("%s can't be changed or deleted by others", async (table) => {
    expect((await b.db.from(table).delete().eq("id", ids[table]).select()).data).toEqual([]);
    expect((await a.db.from(table).select("id").eq("id", ids[table])).data).toHaveLength(1);
  });
  it("stops a user creating rows as someone else, or linking to someone else's recipe", async () => {
    expect((await b.db.from("pantry_items").insert({ ...row, user_id: a.id })).error).toBeTruthy();
    const mine = (await b.db.from("collections").insert({ name: "B" }).select("id").single()).data!.id;
    expect((await b.db.from("collection_recipes").insert({ collection_id: mine, recipe_id: ids.recipes })).error?.code).toBe("23503");
    expect((await b.db.from("cooking_sessions").insert({ recipe_id: ids.recipes, recipe_title: "x", servings: 1 })).error?.code).toBe("23503");
  });
  it("allows only one entry per ingredient", async () => {
    expect((await a.db.from("pantry_items").insert(row)).error?.code).toBe("23505");
  });
  it("enforces the AI quota even under parallel requests, and it can't be reset", async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => b.db.rpc("consume_ai_quota", { p_kind: "test", p_limit: 3 })));
    expect(results.filter((r) => r.data === true)).toHaveLength(3);
    expect((await b.db.from("ai_usage").delete().eq("user_id", b.id)).error).toBeTruthy();
    expect((await anon.rpc("consume_ai_quota", { p_kind: "test", p_limit: 3 })).error).toBeTruthy();
  });
  it("keeps uploads inside the owner's folder", async () => {
    const file = new Blob(["x"], { type: "image/jpeg" });
    expect((await a.db.storage.from("user-media").upload(`${a.id}/t.jpg`, file)).error).toBeNull();
    expect((await b.db.storage.from("user-media").upload(`${a.id}/evil.jpg`, file)).error).toBeTruthy();
    expect((await b.db.storage.from("user-media").createSignedUrl(`${a.id}/t.jpg`, 60)).data?.signedUrl).toBeFalsy();
  });
  it("keeps history when a recipe is deleted, and removes everything with the account", async () => {
    await a.db.from("recipes").delete().eq("id", ids.recipes);
    expect((await a.db.from("cooking_sessions").select("recipe_id").single()).data).toEqual({ recipe_id: null });
    expect((await a.db.rpc("delete_account")).error).toBeNull();
    expect((await a.db.from("pantry_items").select("*")).data ?? []).toEqual([]);
  });
});
