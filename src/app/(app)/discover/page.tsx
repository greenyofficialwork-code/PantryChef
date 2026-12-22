import { DiscoverView } from "@/components/discover-view";
import { isAiConfigured } from "@/lib/ai";
import { getCookbookCards, getPantry, getProfile, getRecipes, toCards } from "@/lib/data/queries";

import { getCountries, getCuisines } from "@/lib/data/world";
import { byName } from "@/lib/i18n/countries";
import { getLang } from "@/lib/i18n/server";

export const metadata = { title: "Discover Recipes" };
export const maxDuration = 240;
export default async function Page({ searchParams }: { searchParams: Promise<{ go?: string; q?: string; country?: string }> }) {
  const [{ go, q, country }, cookbook, rows, pantry, cuisines, countries, profile, lang] = await Promise.all([searchParams, getCookbookCards(), getRecipes("recent", 3), getPantry(), getCuisines(), getCountries(), getProfile(), getLang()]);
  return <DiscoverView cookbook={cookbook} recent={await toCards(rows)} aiReady={isAiConfigured()} stocked={pantry.filter((p) => p.quantity > 0).length} autoStart={go === "1"} country={countries.some((c) => c.code === country) ? country! : null} cuisines={cuisines.map((c) => c.name)} countries={byName(countries, lang)} favourites={profile.cuisines} request={(q ?? "").slice(0, 300)} />;
}
