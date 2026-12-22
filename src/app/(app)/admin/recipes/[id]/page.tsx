import { notFound } from "next/navigation";
import { RecipeEditor } from "@/components/admin/recipe-editor";
import { isAiConfigured } from "@/lib/ai";
import type { LibraryRow, LibrarySource } from "@/lib/data/types";
import { getCookbooks, getCountries, getCuisines, publicImage } from "@/lib/data/world";
import { findDuplicates } from "@/lib/domain/library";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Admin: edit recipe" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await supabaseServer();
  const lists = await Promise.all([getCountries(), getCuisines(), getCookbooks()]);
  const base = { countries: lists[0], cuisines: lists[1], cookbooks: lists[2], aiReady: isAiConfigured() };
  if (id === "new") return <RecipeEditor {...base} row={null} sources={[]} inBooks={[]} versions={[]} translations={[]} duplicates={[]} imageUrl={null} />;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: row } = await db.from("library_recipes").select("*").eq("id", id).maybeSingle<LibraryRow>();
  if (!row) notFound();
  const [sources, books, versions, translations, others] = await Promise.all([
    db.from("library_recipe_sources").select("title, url, license, role").eq("recipe_id", id).order("id").returns<LibrarySource[]>(),
    db.from("cookbook_recipes").select("cookbook_slug").eq("recipe_id", id).returns<{ cookbook_slug: string }[]>(),
    db.from("library_recipe_versions").select("version, title, changed_at").eq("recipe_id", id).order("version", { ascending: false }).limit(50).returns<{ version: number; title: string; changed_at: string }[]>(),
    db.from("library_recipe_translations").select("lang, version, reviewed").eq("recipe_id", id).returns<{ lang: string; version: number; reviewed: boolean }[]>(),
    db.from("library_recipes").select("id, slug, title, data, country_code").limit(5000).returns<LibraryRow[]>(),
  ]);
  return <RecipeEditor key={`${row.id}-${row.version}-${row.updated_at}`} {...base} row={row} imageUrl={publicImage(row.image_path)} sources={sources.data ?? []} inBooks={(books.data ?? []).map((b) => b.cookbook_slug)} versions={versions.data ?? []} translations={translations.data ?? []} duplicates={findDuplicates(row, others.data ?? []).map((d) => ({ id: d.id, title: d.title }))} />;
}
