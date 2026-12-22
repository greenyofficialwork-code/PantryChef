import { PlacesEditor } from "@/components/admin/places-editor";
import type { Cookbook } from "@/lib/data/types";
import { getCountries, getCuisines, getRegions } from "@/lib/data/world";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Admin: places and cookbooks" };
export default async function Page() {
  const db = await supabaseServer();
  const [countries, cuisines, regions, notes, local, books] = await Promise.all([
    getCountries(), getCuisines(), getRegions(), db.from("countries").select("code, food_notes").neq("food_notes", "").returns<{ code: string; food_notes: string }[]>(),
    db.from("country_regions").select("country_code, name").order("name").limit(5000).returns<{ country_code: string; name: string }[]>(), db.from("cookbooks").select("*").order("sort").returns<(Cookbook & { published: boolean })[]>(),
  ]);
  return <PlacesEditor countries={countries.map((c) => ({ code: c.code, name: c.name, food_notes: notes.data?.find((n) => n.code === c.code)?.food_notes ?? "", regions: (local.data ?? []).filter((r) => r.country_code === c.code).map((r) => r.name) }))} cuisines={cuisines} regions={regions} books={books.data ?? []} />;
}
