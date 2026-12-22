import { CookMode, CookUnavailable } from "@/components/cook-mode";
import { isAiConfigured } from "@/lib/ai";
import { getActiveSession, getPantry, getProfile, getRecipe } from "@/lib/data/queries";
import { getLibraryInfo } from "@/lib/data/world";
import { getLang } from "@/lib/i18n/server";
import { getToday, requireUser } from "@/lib/supabase/server";
import { TimerInit } from "@/lib/timers/store";

export const metadata = { title: "Cooking" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ servings?: string }> }) {
  const [{ id }, { servings }, user] = await Promise.all([params, searchParams, requireUser()]);
  const recipe = await getRecipe(id);
  if (!recipe) return <CookUnavailable />;
  const lang = await getLang();
  const [session, pantry, profile, today, info] = await Promise.all([getActiveSession(id), getPantry(), getProfile(), getToday(), getLibraryInfo(recipe.cookbook_slug, lang)]);
  const asked = Number(servings);
  const count = session?.servings ?? (asked >= 1 && asked <= 50 ? asked : recipe.data.servings);
  return <><TimerInit userId={user.id} /><CookMode recipe={recipe} servings={Number(count)} session={session} pantry={pantry} profile={profile} today={today} aiReady={isAiConfigured()} published={info?.translation ?? null} /></>;
}
