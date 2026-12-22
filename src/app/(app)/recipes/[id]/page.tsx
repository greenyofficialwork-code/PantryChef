import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecipeDetail } from "@/components/recipe-detail";
import { isAiConfigured } from "@/lib/ai";
import { getActiveSession, getCollections, getPantry, getProfile, getRecipe, signPaths } from "@/lib/data/queries";
import { getLibraryInfo, publicImage } from "@/lib/data/world";
import { getLang } from "@/lib/i18n/server";
import { getToday } from "@/lib/supabase/server";

type Props = { params: Promise<{ id: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: (await getRecipe((await params).id))?.title ?? "Recipe" });

export default async function Page({ params }: Props) {
  const { id } = await params;
  const recipe = await getRecipe(id);
  if (!recipe) notFound();
  const [pantry, today, profile, collections, session, urls, info] = await Promise.all([getPantry(), getToday(), getProfile(), getCollections(), getActiveSession(id), signPaths([recipe.image_path]), getLibraryInfo(recipe.cookbook_slug, await getLang())]);
  return <RecipeDetail key={id} recipe={recipe} info={info} imageUrl={(recipe.image_path && urls.get(recipe.image_path)) || publicImage(info?.row.image_path ?? null)} pantry={pantry} today={today} profile={profile} collections={collections} session={session} aiReady={isAiConfigured()} />;
}
