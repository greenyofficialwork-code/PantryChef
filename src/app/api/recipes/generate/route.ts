import { aiFor, aiRoute, readJson } from "@/lib/ai";
import { generateInput, generateRecipes } from "@/lib/ai/generate";
import { getPantry, getProfile, getRecipes, toCards } from "@/lib/data/queries";
import type { RecipeRow } from "@/lib/data/types";
import { getToday, supabaseServer } from "@/lib/supabase/server";

export const maxDuration = 240;

export const POST = aiRoute(async (req) => {
  const input = await readJson(req, generateInput);
  const [profile, pantry, today, recent] = await Promise.all([getProfile(), getPantry(), getToday(), getRecipes("recent", 12)]);
  const recipes = await generateRecipes(await aiFor("recipes"), input, { profile, pantry, today, recentTitles: input.request ? [] : recent.map((r) => r.title) });
  if (!recipes.length) return Response.json({ error: "I couldn't come up with something that fits your allergies, diet and filters. Try loosening a filter." }, { status: 422 });

  const db = await supabaseServer();
  const { data, error } = await db.from("recipes").insert(recipes.map(({ data }) => ({ source: "ai", title: data.title, data }))).select("*").returns<RecipeRow[]>();
  if (error || !data) throw new Error(`saving recipes failed: ${error?.code}`);
  // Keep the ranked order; the database may return rows in any order.
  const order = recipes.map((r) => r.data.title);
  return Response.json({ recipes: await toCards(data.sort((a, b) => order.indexOf(a.title) - order.indexOf(b.title))) });
});
