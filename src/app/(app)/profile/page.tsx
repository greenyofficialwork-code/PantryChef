import { ProfileView } from "@/components/profile-view";
import { getProfile, signPaths } from "@/lib/data/queries";
import { getCountries, getCuisines } from "@/lib/data/world";
import { byName } from "@/lib/i18n/countries";
import { getLang } from "@/lib/i18n/server";
import { requireUser } from "@/lib/supabase/server";

export const metadata = { title: "Profile" };
export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const [user, profile, { welcome }, countries, cuisines, lang] = await Promise.all([requireUser(), getProfile(), searchParams, getCountries(), getCuisines(), getLang()]);
  const urls = await signPaths([profile.avatar_path]);
  return <ProfileView profile={profile} email={user.email} avatarUrl={(profile.avatar_path && urls.get(profile.avatar_path)) || null} countries={byName(countries, lang)} cuisines={cuisines.map((c) => c.name)} welcome={welcome === "1"} />;
}
