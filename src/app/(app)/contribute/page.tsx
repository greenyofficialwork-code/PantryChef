import type { Submission } from "@/app/actions/admin";
import { ContributeView } from "@/components/contribute-view";
import { getProfile } from "@/lib/data/queries";
import { getCountries, getCuisines } from "@/lib/data/world";
import { byName } from "@/lib/i18n/countries";
import { getLang } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata = { title: "Share a recipe" };
export default async function Page({ searchParams }: { searchParams: Promise<{ country?: string }> }) {
  const [{ country }, profile, countries, cuisines, lang, db] = await Promise.all([searchParams, getProfile(), getCountries(), getCuisines(), getLang(), supabaseServer()]);
  // Administrators can read everyone's, so ask for this person's own.
  const { data } = await db.from("recipe_submissions").select("id, title, status, reviewer_note").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(50).returns<Submission[]>();
  return <ContributeView countries={byName(countries, lang)} cuisines={cuisines} mine={data ?? []} name={profile.display_name} userId={profile.id} country={countries.some((c) => c.code === country) ? country! : null} />;
}
