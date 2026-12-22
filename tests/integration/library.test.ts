import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeAdmin } from "../make-admin";

/** Who may read and change the recipe library, and what it's allowed to claim. */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
if (!/127\.0\.0\.1|localhost/.test(url ?? "")) throw new Error("These tests create users, so they only run against a local Supabase.");
const newUser = async () => {
  const db = createClient(url, key, { auth: { persistSession: false } });
  const email = `lib-${crypto.randomUUID()}@example.com`;
  const { data, error } = await db.auth.signUp({ email, password: "correct-horse-battery" });
  if (error) throw error;
  return { db, id: data.user!.id, email };
};
type User = { db: SupabaseClient; id: string; email: string };
let member: User, other: User, admin: User;
const slug = () => `test-${crypto.randomUUID()}`;
const recipe = (extra = {}) => ({ slug: slug(), title: "Test stew", cuisine: "Thai", country_code: "TH", kind: "home_version", status: "draft", data: { title: "Test stew", ingredients: [{ key: "garlic", name: "Garlic", optional: false }], steps: [] }, ...extra });
const submission = () => ({ title: "Lola's soup", country_code: "PH", data: { title: "Lola's soup" }, source_note: "My grandmother", credit_name: "Ana" });

beforeAll(async () => {
  [member, other, admin] = await Promise.all([newUser(), newUser(), newUser()]);
  makeAdmin(admin.email);
});

describe("the recipe library", () => {
  it("lets members read what's published, and nothing else", async () => {
    const draft = (await admin.db.from("library_recipes").insert(recipe()).select("id").single()).data!.id;
    expect((await member.db.from("library_recipes").select("id").eq("status", "published").limit(5)).data).toHaveLength(5);
    expect((await member.db.from("library_recipes").select("id").eq("id", draft)).data).toEqual([]);
    expect((await admin.db.from("library_recipes").select("id").eq("id", draft)).data).toHaveLength(1);
  });
  it.each(["library_recipes", "cookbooks", "countries", "cuisines", "ingredients", "library_recipe_sources", "library_recipe_translations"])("%s can't be changed by members", async (table) => {
    const before = (await admin.db.from(table).select("*").limit(1)).data!;
    const col = { library_recipes: "title", cookbooks: "title", countries: "name", cuisines: "description", ingredients: "description", library_recipe_sources: "title", library_recipe_translations: "lang" }[table]!;
    const id = { cookbooks: "slug", countries: "code", cuisines: "name", ingredients: "key" }[table] ?? "id";
    if (before[0]?.[id]) expect((await member.db.from(table).update({ [col]: "hacked" }).eq(id, before[0][id]).select()).data ?? []).toEqual([]);
    expect((await member.db.from(table).delete().not(col, "is", null).select(col)).data ?? []).toEqual([]);
    expect((await admin.db.from(table).select("*").limit(1)).data).toEqual(before);
  });
  it("members can't add recipes or make themselves administrators", async () => {
    expect((await member.db.from("library_recipes").insert(recipe({ status: "published" }))).error).not.toBeNull();
    expect((await member.db.from("app_admins").insert({ user_id: member.id })).error).not.toBeNull();
    expect((await member.db.rpc("is_admin")).data).toBe(false);
    expect((await admin.db.rpc("is_admin")).data).toBe(true);
  });
  it("won't call a recipe traditional without a check and a source, even for administrators", async () => {
    expect((await admin.db.from("library_recipes").insert(recipe({ kind: "traditional" }))).error).not.toBeNull();
    const { id } = (await admin.db.from("library_recipes").insert(recipe()).select("id").single()).data!;
    const verify = () => admin.db.from("library_recipes").update({ kind: "traditional", verified_at: new Date().toISOString(), verified_by: admin.id }).eq("id", id).select("kind, verified_at");
    expect((await verify()).error).not.toBeNull();
    await admin.db.from("library_recipe_sources").insert({ recipe_id: id, title: "The place the text came from", license: "CC0", role: "content" });
    expect((await verify()).error).not.toBeNull();
    const source = (await admin.db.from("library_recipe_sources").insert({ recipe_id: id, title: "A cookbook", license: "Cited only", role: "evidence" }).select("id").single()).data!.id;
    expect((await verify()).data![0].kind).toBe("traditional");
    // The proof can't be taken away while the claim stands.
    expect((await admin.db.from("library_recipe_sources").delete().eq("id", source)).error).not.toBeNull();
    // Changing the recipe drops the claim and keeps the old text.
    await admin.db.from("library_recipes").update({ data: { title: "Test stew", ingredients: [{ key: "onion", name: "Onion", optional: false }], steps: [] } }).eq("id", id);
    expect((await admin.db.from("library_recipes").select("kind, verified_at, version").eq("id", id).single()).data).toEqual({ kind: "home_version", verified_at: null, version: 2 });
    expect((await admin.db.from("library_recipe_versions").select("version").eq("recipe_id", id)).data).toEqual([{ version: 1 }]);
    expect((await admin.db.from("library_recipe_ingredients").select("ingredient_key").eq("recipe_id", id)).data).toEqual([{ ingredient_key: "onion" }]);
  });
  it("counts opens without saying who", async () => {
    const id = (await member.db.from("library_recipes").select("slug").limit(1).single()).data!.slug;
    expect((await member.db.rpc("record_library_open", { p_slug: id })).error).toBeNull();
    for (const row of (await member.db.from("library_opens").select("*")).data!) expect(Object.keys(row).sort()).toEqual(["day", "opens", "recipe_id"]);
  });
});

afterAll(async () => { for (const u of [member, other]) await u.db.from("recipe_submissions").delete().eq("user_id", u.id); });

describe("submissions", () => {
  it("are seen by their author and administrators only, and nobody approves their own", async () => {
    const { data, error } = await member.db.from("recipe_submissions").insert(submission()).select("id, status").single();
    expect(error).toBeNull();
    expect(data!.status).toBe("pending");
    expect((await other.db.from("recipe_submissions").select("id")).data).toEqual([]);
    expect((await admin.db.from("recipe_submissions").select("id").eq("id", data!.id)).data).toHaveLength(1);
    await member.db.from("recipe_submissions").update({ status: "approved" }).eq("id", data!.id);
    expect((await member.db.from("recipe_submissions").select("status").eq("id", data!.id).single()).data!.status).toBe("pending");
    expect((await member.db.from("recipe_submissions").insert({ ...submission(), status: "approved" })).error).not.toBeNull();
    expect((await member.db.from("recipe_submissions").insert({ ...submission(), user_id: other.id })).error).not.toBeNull();
  });
  it("are limited to ten waiting at a time", async () => {
    for (let i = 0; i < 10; i++) expect((await other.db.from("recipe_submissions").insert(submission())).error).toBeNull();
    expect((await other.db.from("recipe_submissions").insert(submission())).error).not.toBeNull();
  });
});
