import { IngredientEditor, type Food } from "@/components/admin/ingredient-editor";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Admin: ingredients" };
export default async function Page() {
  const db = await supabaseServer();
  const [{ data }, { data: names }] = await Promise.all([db.from("ingredients").select("*").order("name").limit(5000).returns<Food[]>(), db.from("ingredient_translations").select("ingredient_key, lang, names").limit(1000).returns<{ ingredient_key: string; lang: string; names: string[] }[]>()]);
  return <IngredientEditor foods={data ?? []} names={names ?? []} />;
}
